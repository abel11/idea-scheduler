import { useCallback, useEffect, useState } from "react";
import {
  getAuthStatus,
  getPreferences,
  savePreferences,
  scheduleIdea,
  suggestSlots,
} from "./api";
import type { TimePreferences, TimeSlot } from "./types";

type Tab = "idea" | "preferences";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatSlot(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: timezone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

function AuthBanner({
  connected,
  onRefresh,
}: {
  connected: boolean;
  onRefresh: () => void;
}) {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const auth = params.get("auth");
    if (auth) {
      window.history.replaceState({}, "", window.location.pathname);
      onRefresh();
    }
  }, [onRefresh]);

  return (
    <div
      className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-4 ${
        connected
          ? "border-emerald-800 bg-emerald-950/50"
          : "border-amber-800 bg-amber-950/50"
      }`}
    >
      <div>
        <p className="font-medium">
          {connected ? "Google Calendar connected" : "Google Calendar not connected"}
        </p>
        <p className="text-sm text-slate-400 mt-0.5">
          {connected
            ? "You're ready to schedule idea sessions."
            : "Connect your calendar to find open slots and create events."}
        </p>
      </div>
      {!connected && (
        <a
          href="/auth/google"
          className="shrink-0 rounded-lg bg-white text-slate-900 px-4 py-2 text-sm font-medium hover:bg-slate-100 transition-colors"
        >
          Connect Calendar
        </a>
      )}
    </div>
  );
}

function PreferencesPanel({
  prefs,
  onSave,
}: {
  prefs: TimePreferences;
  onSave: (p: Partial<TimePreferences>) => Promise<void>;
}) {
  const [form, setForm] = useState(prefs);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setForm(prefs);
  }, [prefs]);

  function toggleDay(day: number) {
    setForm((prev) => {
      const days = prev.preferredDays.includes(day)
        ? prev.preferredDays.filter((d) => d !== day)
        : [...prev.preferredDays, day].sort();
      return { ...prev, preferredDays: days };
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await onSave(form);
      setMessage("Preferences saved.");
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-2">
          Preferred days
        </label>
        <div className="flex flex-wrap gap-2">
          {DAY_LABELS.map((label, i) => (
            <button
              key={label}
              type="button"
              onClick={() => toggleDay(i)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium border transition-colors ${
                form.preferredDays.includes(i)
                  ? "bg-indigo-600 border-indigo-500 text-white"
                  : "border-slate-700 text-slate-400 hover:border-slate-500"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="startTime" className="block text-sm font-medium text-slate-300 mb-1">
            Start time
          </label>
          <input
            id="startTime"
            type="time"
            value={form.startTime}
            onChange={(e) => setForm({ ...form, startTime: e.target.value })}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label htmlFor="endTime" className="block text-sm font-medium text-slate-300 mb-1">
            End time
          </label>
          <input
            id="endTime"
            type="time"
            value={form.endTime}
            onChange={(e) => setForm({ ...form, endTime: e.target.value })}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label htmlFor="sessionMinutes" className="block text-sm font-medium text-slate-300 mb-1">
          Session length
        </label>
        <select
          id="sessionMinutes"
          value={form.sessionMinutes}
          onChange={(e) => setForm({ ...form, sessionMinutes: Number(e.target.value) })}
          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
        >
          <option value={30}>30 minutes</option>
          <option value={60}>60 minutes</option>
          <option value={90}>90 minutes</option>
        </select>
      </div>

      <div>
        <label htmlFor="timezone" className="block text-sm font-medium text-slate-300 mb-1">
          Timezone
        </label>
        <input
          id="timezone"
          type="text"
          value={form.timezone}
          onChange={(e) => setForm({ ...form, timezone: e.target.value })}
          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium hover:bg-indigo-500 disabled:opacity-50 transition-colors"
      >
        {saving ? "Saving…" : "Save preferences"}
      </button>

      {message && <p className="text-sm text-slate-400">{message}</p>}
    </form>
  );
}

function IdeaPanel({
  connected,
  timezone,
}: {
  connected: boolean;
  timezone: string;
}) {
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [selected, setSelected] = useState<TimeSlot | null>(null);
  const [loading, setLoading] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successLink, setSuccessLink] = useState<string | null>(null);

  async function handleFindSlots(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    setLoading(true);
    setError(null);
    setSuccessLink(null);
    setSelected(null);
    setSlots([]);

    try {
      const result = await suggestSlots(title.trim(), notes.trim() || undefined);
      setSlots(result.slots);
      if (result.slots.length === 0) {
        setError("No open slots found in your preferred times. Try adjusting preferences.");
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSchedule() {
    if (!selected || !title.trim()) return;

    setScheduling(true);
    setError(null);

    try {
      const result = await scheduleIdea(
        title.trim(),
        selected.start,
        selected.end,
        notes.trim() || undefined
      );
      setSuccessLink(result.htmlLink ?? null);
      setSlots([]);
      setSelected(null);
      setTitle("");
      setNotes("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setScheduling(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleFindSlots} className="space-y-4">
        <div>
          <label htmlFor="title" className="block text-sm font-medium text-slate-300 mb-1">
            Idea title
          </label>
          <input
            id="title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Build a habit tracker app"
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
            required
          />
        </div>

        <div>
          <label htmlFor="notes" className="block text-sm font-medium text-slate-300 mb-1">
            Notes (optional)
          </label>
          <textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="First steps, links, context…"
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm resize-none"
          />
        </div>

        <button
          type="submit"
          disabled={!connected || loading || !title.trim()}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium hover:bg-indigo-500 disabled:opacity-50 transition-colors"
        >
          {loading ? "Finding times…" : "Find times"}
        </button>
      </form>

      {error && (
        <p className="text-sm text-red-400 rounded-lg border border-red-900 bg-red-950/40 px-3 py-2">
          {error}
        </p>
      )}

      {successLink && (
        <div className="rounded-lg border border-emerald-800 bg-emerald-950/40 px-4 py-3 text-sm">
          <p className="font-medium text-emerald-300">Event scheduled!</p>
          <a
            href={successLink}
            target="_blank"
            rel="noreferrer"
            className="text-indigo-400 hover:text-indigo-300 underline mt-1 inline-block"
          >
            Open in Google Calendar
          </a>
        </div>
      )}

      {slots.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm font-medium text-slate-300">Pick a time slot</p>
          <div className="space-y-2">
            {slots.map((slot) => (
              <label
                key={slot.start}
                className={`flex items-center gap-3 rounded-xl border px-4 py-3 cursor-pointer transition-colors ${
                  selected?.start === slot.start
                    ? "border-indigo-500 bg-indigo-950/40"
                    : "border-slate-800 hover:border-slate-600"
                }`}
              >
                <input
                  type="radio"
                  name="slot"
                  checked={selected?.start === slot.start}
                  onChange={() => setSelected(slot)}
                  className="accent-indigo-500"
                />
                <span className="text-sm">
                  {formatSlot(slot.start, timezone)} – {formatSlot(slot.end, timezone)}
                </span>
              </label>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSchedule}
            disabled={!selected || scheduling}
            className="rounded-lg bg-white text-slate-900 px-4 py-2 text-sm font-medium hover:bg-slate-100 disabled:opacity-50 transition-colors"
          >
            {scheduling ? "Scheduling…" : "Schedule session"}
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [tab, setTab] = useState<Tab>("idea");
  const [connected, setConnected] = useState(false);
  const [prefs, setPrefs] = useState<TimePreferences | null>(null);

  const refreshAuth = useCallback(async () => {
    try {
      const status = await getAuthStatus();
      setConnected(status.connected);
    } catch {
      setConnected(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
    getPreferences()
      .then(setPrefs)
      .catch(() => setPrefs(null));
  }, [refreshAuth]);

  async function handleSavePreferences(partial: Partial<TimePreferences>) {
    const updated = await savePreferences(partial);
    setPrefs(updated);
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-lg font-semibold tracking-tight">Idea Scheduler</h1>
          <nav className="flex gap-1">
            {(["idea", "preferences"] as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-lg px-3 py-1.5 text-sm capitalize transition-colors ${
                  tab === t
                    ? "bg-slate-800 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {t === "idea" ? "New Idea" : "Preferences"}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-8 space-y-8">
        <AuthBanner connected={connected} onRefresh={refreshAuth} />

        {tab === "preferences" && prefs && (
          <section>
            <h2 className="text-base font-medium mb-4">Time preferences</h2>
            <PreferencesPanel prefs={prefs} onSave={handleSavePreferences} />
          </section>
        )}

        {tab === "idea" && prefs && (
          <section>
            <h2 className="text-base font-medium mb-4">Capture an idea</h2>
            <IdeaPanel connected={connected} timezone={prefs.timezone} />
          </section>
        )}
      </main>
    </div>
  );
}
