import { useCallback, useEffect, useState } from "react";
import {
  getAuthStatus,
  getDeclineLog,
  getPreferences,
  runAutoDecline,
  savePreferences,
  scheduleIdea,
  suggestSlots,
} from "./api";
import type { DeclineLogEntry, TimePreferences, TimeSlot } from "./types";

type Tab = "idea" | "preferences";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const btnPrimary =
  "inline-flex items-center justify-center rounded-md bg-neutral-900 px-4 py-2 text-sm text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40";

const btnSecondary =
  "inline-flex items-center justify-center rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm text-neutral-700 transition hover:border-neutral-400 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40";

const fieldClass =
  "w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400";

const labelClass = "mb-1.5 block text-xs font-medium uppercase tracking-wide text-neutral-500";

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
    <div className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-6">
      <div className="flex items-start gap-3">
        <span
          className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
            connected ? "bg-emerald-500" : "bg-neutral-300"
          }`}
        />
        <div>
          <p className="text-sm font-medium text-neutral-900">
            {connected ? "Calendar connected" : "Calendar not connected"}
          </p>
          <p className="mt-0.5 text-sm text-neutral-500">
            {connected
              ? "Ready to schedule."
              : "Connect Google Calendar to continue."}
          </p>
        </div>
      </div>
      {!connected && (
        <a href="/auth/google" className={btnPrimary}>
          Connect
        </a>
      )}
    </div>
  );
}

function PreferencesPanel({
  prefs,
  connected,
  onSave,
}: {
  prefs: TimePreferences;
  connected: boolean;
  onSave: (p: Partial<TimePreferences>) => Promise<void>;
}) {
  const [form, setForm] = useState(prefs);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [runningDecline, setRunningDecline] = useState(false);
  const [declineMessage, setDeclineMessage] = useState<string | null>(null);
  const [declineLog, setDeclineLog] = useState<DeclineLogEntry[]>([]);

  useEffect(() => {
    setForm(prefs);
  }, [prefs]);

  useEffect(() => {
    if (!connected) {
      setDeclineLog([]);
      return;
    }
    getDeclineLog()
      .then((res) => setDeclineLog(res.log))
      .catch(() => setDeclineLog([]));
  }, [connected]);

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
      setMessage("Saved.");
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function handleRunDecline() {
    setRunningDecline(true);
    setDeclineMessage(null);
    try {
      const result = await runAutoDecline();
      setDeclineMessage(result.message);
      const log = await getDeclineLog();
      setDeclineLog(log.log);
    } catch (err) {
      setDeclineMessage((err as Error).message);
    } finally {
      setRunningDecline(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <div>
        <p className={labelClass}>Preferred days</p>
        <div className="flex flex-wrap gap-2">
          {DAY_LABELS.map((label, i) => (
            <button
              key={label}
              type="button"
              onClick={() => toggleDay(i)}
              className={`min-w-[3rem] rounded-md px-3 py-1.5 text-sm transition ${
                form.preferredDays.includes(i)
                  ? "bg-neutral-900 text-white"
                  : "border border-neutral-200 text-neutral-600 hover:border-neutral-400"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="startTime" className={labelClass}>
            Start
          </label>
          <input
            id="startTime"
            type="time"
            value={form.startTime}
            onChange={(e) => setForm({ ...form, startTime: e.target.value })}
            className={fieldClass}
          />
        </div>
        <div>
          <label htmlFor="endTime" className={labelClass}>
            End
          </label>
          <input
            id="endTime"
            type="time"
            value={form.endTime}
            onChange={(e) => setForm({ ...form, endTime: e.target.value })}
            className={fieldClass}
          />
        </div>
      </div>

      <div>
        <label htmlFor="sessionMinutes" className={labelClass}>
          Session length
        </label>
        <select
          id="sessionMinutes"
          value={form.sessionMinutes}
          onChange={(e) => setForm({ ...form, sessionMinutes: Number(e.target.value) })}
          className={fieldClass}
        >
          <option value={30}>30 min</option>
          <option value={60}>60 min</option>
          <option value={90}>90 min</option>
        </select>
      </div>

      <div>
        <label htmlFor="timezone" className={labelClass}>
          Timezone
        </label>
        <input
          id="timezone"
          type="text"
          value={form.timezone}
          onChange={(e) => setForm({ ...form, timezone: e.target.value })}
          className={fieldClass}
        />
      </div>

      <section className="space-y-5 border-t border-neutral-200 pt-8">
        <div>
          <h2 className="text-sm font-medium text-neutral-900">Automated decline</h2>
          <p className="mt-1 text-sm text-neutral-500">
            While the server is running, decline pending invites that conflict with protected time.
          </p>
        </div>

        <label className="flex items-start gap-3 text-sm text-neutral-800">
          <input
            type="checkbox"
            checked={form.autoDeclineEnabled}
            onChange={(e) => setForm({ ...form, autoDeclineEnabled: e.target.checked })}
            className="mt-0.5 accent-neutral-900"
          />
          <span>
            Enable auto-decline
            <span className="mt-0.5 block text-neutral-500">
              Protects scheduled idea sessions. Checks about every 5 minutes.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-3 text-sm text-neutral-800">
          <input
            type="checkbox"
            checked={form.autoDeclineProtectPreferredHours}
            onChange={(e) =>
              setForm({ ...form, autoDeclineProtectPreferredHours: e.target.checked })
            }
            className="mt-0.5 accent-neutral-900"
          />
          <span>
            Also protect preferred hours
            <span className="mt-0.5 block text-neutral-500">
              Decline invites that fall inside your preferred days and hours above.
            </span>
          </span>
        </label>

        <div>
          <label htmlFor="autoDeclineMessage" className={labelClass}>
            Decline message
          </label>
          <textarea
            id="autoDeclineMessage"
            value={form.autoDeclineMessage}
            onChange={(e) => setForm({ ...form, autoDeclineMessage: e.target.value })}
            rows={3}
            className={`${fieldClass} resize-none`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleRunDecline}
            disabled={!connected || runningDecline}
            className={btnSecondary}
          >
            {runningDecline ? "Checking…" : "Run now"}
          </button>
          {declineMessage && <p className="text-sm text-neutral-500">{declineMessage}</p>}
        </div>

        {declineLog.length > 0 && (
          <div className="space-y-3">
            <p className={labelClass}>Recent declines</p>
            <ul className="divide-y divide-neutral-200 overflow-hidden rounded-md border border-neutral-200">
              {declineLog.slice(0, 8).map((entry) => (
                <li key={`${entry.eventId}-${entry.declinedAt}`} className="px-4 py-3 text-sm">
                  <p className="font-medium text-neutral-900">{entry.summary}</p>
                  <p className="mt-0.5 text-neutral-500">
                    {formatSlot(entry.start, form.timezone)} · declined{" "}
                    {formatSlot(entry.declinedAt, form.timezone)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <div className="flex items-center gap-4">
        <button type="submit" disabled={saving} className={btnPrimary}>
          {saving ? "Saving…" : "Save"}
        </button>
        {message && <p className="text-sm text-neutral-500">{message}</p>}
      </div>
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
        setError("No open slots found. Try adjusting your preferences.");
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
    <div className="space-y-8">
      <form onSubmit={handleFindSlots} className="space-y-5">
        <div>
          <label htmlFor="title" className={labelClass}>
            Idea
          </label>
          <input
            id="title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What do you want to work on?"
            className={fieldClass}
            required
          />
        </div>

        <div>
          <label htmlFor="notes" className={labelClass}>
            Notes
          </label>
          <textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Optional context"
            className={`${fieldClass} resize-none`}
          />
        </div>

        <button
          type="submit"
          disabled={!connected || loading || !title.trim()}
          className={btnPrimary}
        >
          {loading ? "Finding…" : "Find times"}
        </button>
      </form>

      {error && (
        <p className="text-sm text-red-600">{error}</p>
      )}

      {successLink && (
        <div className="text-sm">
          <p className="font-medium text-neutral-900">Scheduled.</p>
          <a
            href={successLink}
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-block text-neutral-600 underline underline-offset-2 hover:text-neutral-900"
          >
            Open in Google Calendar
          </a>
        </div>
      )}

      {slots.length > 0 && (
        <div className="space-y-4">
          <p className={labelClass}>Pick a time</p>
          <div className="divide-y divide-neutral-200 border border-neutral-200 rounded-md overflow-hidden">
            {slots.map((slot) => (
              <label
                key={slot.start}
                className={`flex cursor-pointer items-center gap-3 px-4 py-3 transition ${
                  selected?.start === slot.start ? "bg-neutral-50" : "bg-white hover:bg-neutral-50"
                }`}
              >
                <input
                  type="radio"
                  name="slot"
                  checked={selected?.start === slot.start}
                  onChange={() => setSelected(slot)}
                  className="accent-neutral-900"
                />
                <span className="text-sm text-neutral-800">
                  {formatSlot(slot.start, timezone)} – {formatSlot(slot.end, timezone)}
                </span>
              </label>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSchedule}
            disabled={!selected || scheduling}
            className={btnSecondary}
          >
            {scheduling ? "Scheduling…" : "Schedule"}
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
      <div className="mx-auto max-w-lg px-6 py-10">
        <header className="mb-10 flex items-baseline justify-between">
          <h1 className="text-xl font-semibold tracking-tight text-neutral-900">
            Idea Scheduler
          </h1>
          <nav className="flex gap-4 text-sm">
            {(["idea", "preferences"] as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`transition ${
                  tab === t
                    ? "font-medium text-neutral-900"
                    : "text-neutral-400 hover:text-neutral-600"
                }`}
              >
                {t === "idea" ? "New" : "Settings"}
              </button>
            ))}
          </nav>
        </header>

        <main className="space-y-10">
          <AuthBanner connected={connected} onRefresh={refreshAuth} />

          {tab === "preferences" && prefs && (
            <PreferencesPanel
              prefs={prefs}
              connected={connected}
              onSave={handleSavePreferences}
            />
          )}

          {tab === "idea" && prefs && (
            <IdeaPanel connected={connected} timezone={prefs.timezone} />
          )}
        </main>
      </div>
    </div>
  );
}
