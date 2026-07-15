import type { calendar_v3 } from "googleapis";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { getCalendarClient, isAuthenticated } from "./google.js";
import { getPreferences } from "./preferences.js";
import type { DeclineLogEntry, DeclineRunResult, TimePreferences } from "./types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "..", "data");
const LOG_PATH = path.join(DATA_DIR, "decline-log.json");
const IDEA_EVENT_PREFIX = "Work on idea:";
const MAX_LOG_ENTRIES = 50;

function parseTime(time: string): { hours: number; minutes: number } {
  const [hours, minutes] = time.split(":").map(Number);
  return { hours, minutes };
}

function getDatePartsInTimezone(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";

  const dayMap: Record<string, number> = {
    Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
  };

  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    dayOfWeek: dayMap[get("weekday")] ?? 0,
  };
}

function zonedTimeToUtc(
  year: number,
  month: number,
  day: number,
  hours: number,
  minutes: number,
  timezone: string
): Date {
  const guess = new Date(Date.UTC(year, month - 1, day, hours, minutes));
  const utcDate = new Date(guess.toLocaleString("en-US", { timeZone: "UTC" }));
  const tzDate = new Date(guess.toLocaleString("en-US", { timeZone: timezone }));
  const offset = tzDate.getTime() - utcDate.getTime();
  return new Date(guess.getTime() - offset);
}

function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && aEnd > bStart;
}

function eventBounds(event: calendar_v3.Schema$Event): { start: Date; end: Date } | null {
  const startRaw = event.start?.dateTime ?? event.start?.date;
  const endRaw = event.end?.dateTime ?? event.end?.date;
  if (!startRaw || !endRaw) return null;
  return { start: new Date(startRaw), end: new Date(endRaw) };
}

function buildPreferredWindows(
  prefs: TimePreferences,
  rangeStart: Date,
  rangeEnd: Date
): Array<{ start: Date; end: Date }> {
  const windows: Array<{ start: Date; end: Date }> = [];
  const { preferredDays, startTime, endTime, timezone } = prefs;
  const { hours: startH, minutes: startM } = parseTime(startTime);
  const { hours: endH, minutes: endM } = parseTime(endTime);

  const cursor = new Date(rangeStart);
  cursor.setUTCHours(0, 0, 0, 0);

  while (cursor <= rangeEnd) {
    const { year, month, day, dayOfWeek } = getDatePartsInTimezone(cursor, timezone);
    if (preferredDays.includes(dayOfWeek)) {
      const start = zonedTimeToUtc(year, month, day, startH, startM, timezone);
      const end = zonedTimeToUtc(year, month, day, endH, endM, timezone);
      if (overlaps(start, end, rangeStart, rangeEnd)) {
        windows.push({ start, end });
      }
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return windows;
}

function isIdeaSession(event: calendar_v3.Schema$Event): boolean {
  return Boolean(event.summary?.startsWith(IDEA_EVENT_PREFIX));
}

function isPendingInvite(event: calendar_v3.Schema$Event): boolean {
  if (event.status === "cancelled") return false;
  if (event.organizer?.self) return false;
  const self = event.attendees?.find((a) => a.self);
  return self?.responseStatus === "needsAction";
}

async function loadLog(): Promise<DeclineLogEntry[]> {
  try {
    const raw = await fs.readFile(LOG_PATH, "utf-8");
    return JSON.parse(raw) as DeclineLogEntry[];
  } catch {
    return [];
  }
}

async function appendLog(entries: DeclineLogEntry[]): Promise<DeclineLogEntry[]> {
  if (entries.length === 0) return loadLog();
  await fs.mkdir(DATA_DIR, { recursive: true });
  const existing = await loadLog();
  const updated = [...entries, ...existing].slice(0, MAX_LOG_ENTRIES);
  await fs.writeFile(LOG_PATH, JSON.stringify(updated, null, 2));
  return updated;
}

export async function getDeclineLog(): Promise<DeclineLogEntry[]> {
  return loadLog();
}

async function listUpcomingEvents(
  calendar: calendar_v3.Calendar,
  timeMin: string,
  timeMax: string
): Promise<calendar_v3.Schema$Event[]> {
  const events: calendar_v3.Schema$Event[] = [];
  let pageToken: string | undefined;

  do {
    const res = await calendar.events.list({
      calendarId: "primary",
      timeMin,
      timeMax,
      singleEvents: true,
      orderBy: "startTime",
      maxResults: 100,
      pageToken,
    });
    events.push(...(res.data.items ?? []));
    pageToken = res.data.nextPageToken ?? undefined;
  } while (pageToken);

  return events;
}

async function declineEvent(
  calendar: calendar_v3.Calendar,
  event: calendar_v3.Schema$Event,
  message: string
): Promise<void> {
  if (!event.id || !event.attendees) {
    throw new Error("Event is missing id or attendees");
  }

  const attendees = event.attendees.map((attendee) => {
    if (!attendee.self) return attendee;
    return {
      ...attendee,
      responseStatus: "declined",
      comment: message,
    };
  });

  await calendar.events.patch({
    calendarId: "primary",
    eventId: event.id,
    sendUpdates: "all",
    requestBody: { attendees },
  });
}

export async function runAutoDecline(options?: {
  force?: boolean;
}): Promise<DeclineRunResult> {
  const prefs = await getPreferences();
  const checkedAt = new Date().toISOString();

  if (!options?.force && !prefs.autoDeclineEnabled) {
    return { checkedAt, declined: [], skipped: 0, message: "Auto-decline is disabled" };
  }

  if (!(await isAuthenticated())) {
    return { checkedAt, declined: [], skipped: 0, message: "Not connected to Google Calendar" };
  }

  const calendar = await getCalendarClient();
  const now = new Date();
  const rangeEnd = new Date(now.getTime() + prefs.lookaheadDays * 24 * 60 * 60 * 1000);
  const events = await listUpcomingEvents(calendar, now.toISOString(), rangeEnd.toISOString());

  const protectedBlocks: Array<{ start: Date; end: Date }> = [];

  for (const event of events) {
    if (!isIdeaSession(event)) continue;
    const bounds = eventBounds(event);
    if (bounds) protectedBlocks.push(bounds);
  }

  if (prefs.autoDeclineProtectPreferredHours) {
    protectedBlocks.push(...buildPreferredWindows(prefs, now, rangeEnd));
  }

  if (protectedBlocks.length === 0) {
    return {
      checkedAt,
      declined: [],
      skipped: 0,
      message: "No protected time blocks found in the lookahead window",
    };
  }

  const pending = events.filter(isPendingInvite);
  const declined: DeclineLogEntry[] = [];
  let skipped = 0;

  for (const event of pending) {
    const bounds = eventBounds(event);
    if (!bounds) {
      skipped += 1;
      continue;
    }

    const conflicts = protectedBlocks.some((block) =>
      overlaps(bounds.start, bounds.end, block.start, block.end)
    );

    if (!conflicts) {
      skipped += 1;
      continue;
    }

    try {
      await declineEvent(calendar, event, prefs.autoDeclineMessage);
      declined.push({
        eventId: event.id ?? "",
        summary: event.summary ?? "(untitled)",
        start: bounds.start.toISOString(),
        end: bounds.end.toISOString(),
        declinedAt: new Date().toISOString(),
        reason: prefs.autoDeclineMessage,
      });
    } catch {
      skipped += 1;
    }
  }

  await appendLog(declined);

  return {
    checkedAt,
    declined,
    skipped,
    message:
      declined.length > 0
        ? `Declined ${declined.length} invite${declined.length === 1 ? "" : "s"}`
        : "No conflicting invites to decline",
  };
}

let pollTimer: ReturnType<typeof setInterval> | null = null;

export function startAutoDeclinePolling(intervalMs = 5 * 60_000): void {
  if (pollTimer) return;

  const tick = async () => {
    try {
      const prefs = await getPreferences();
      if (!prefs.autoDeclineEnabled) return;
      await runAutoDecline();
    } catch (err) {
      console.error("Auto-decline poll failed:", (err as Error).message);
    }
  };

  void tick();
  pollTimer = setInterval(tick, intervalMs);
}
