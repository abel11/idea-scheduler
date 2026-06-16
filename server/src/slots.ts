import type { calendar_v3 } from "googleapis";
import type { TimePreferences, TimeSlot } from "./types.js";
import { getCalendarClient } from "./google.js";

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

function buildCandidates(prefs: TimePreferences): TimeSlot[] {
  const candidates: TimeSlot[] = [];
  const now = new Date();
  const { preferredDays, startTime, endTime, sessionMinutes, lookaheadDays, timezone } = prefs;
  const { hours: startH, minutes: startM } = parseTime(startTime);
  const { hours: endH, minutes: endM } = parseTime(endTime);

  for (let dayOffset = 0; dayOffset < lookaheadDays; dayOffset++) {
    const day = new Date(now);
    day.setDate(day.getDate() + dayOffset);

    const { year, month, day: dom, dayOfWeek } = getDatePartsInTimezone(day, timezone);
    if (!preferredDays.includes(dayOfWeek)) continue;

    let slotStart = zonedTimeToUtc(year, month, dom, startH, startM, timezone);
    const dayEnd = zonedTimeToUtc(year, month, dom, endH, endM, timezone);

    while (slotStart.getTime() + sessionMinutes * 60_000 <= dayEnd.getTime()) {
      const slotEnd = new Date(slotStart.getTime() + sessionMinutes * 60_000);

      if (slotEnd > now) {
        candidates.push({
          start: slotStart.toISOString(),
          end: slotEnd.toISOString(),
        });
      }

      slotStart = new Date(slotStart.getTime() + sessionMinutes * 60_000);
    }
  }

  return candidates;
}

function extractBusyBlocks(
  freeBusy: calendar_v3.Schema$FreeBusyResponse,
  calendarId = "primary"
): Array<{ start: Date; end: Date }> {
  const cal = freeBusy.calendars?.[calendarId];
  if (!cal?.busy) return [];

  return cal.busy
    .filter((b) => b.start && b.end)
    .map((b) => ({ start: new Date(b.start!), end: new Date(b.end!) }));
}

export async function findAvailableSlots(prefs: TimePreferences): Promise<TimeSlot[]> {
  const candidates = buildCandidates(prefs);
  if (candidates.length === 0) return [];

  const calendar = await getCalendarClient();
  const rangeStart = candidates[0].start;
  const rangeEnd = candidates[candidates.length - 1].end;

  const freeBusy = await calendar.freebusy.query({
    requestBody: {
      timeMin: rangeStart,
      timeMax: rangeEnd,
      timeZone: prefs.timezone,
      items: [{ id: "primary" }],
    },
  });

  const busyBlocks = extractBusyBlocks(freeBusy.data);
  const available: TimeSlot[] = [];

  for (const candidate of candidates) {
    const cStart = new Date(candidate.start);
    const cEnd = new Date(candidate.end);
    const isBusy = busyBlocks.some((b) => overlaps(cStart, cEnd, b.start, b.end));
    if (!isBusy) {
      available.push(candidate);
    }
    if (available.length >= prefs.maxSuggestions) break;
  }

  return available;
}

export async function createCalendarEvent(
  title: string,
  notes: string | undefined,
  start: string,
  end: string
): Promise<{ eventId: string; htmlLink: string | null | undefined }> {
  const calendar = await getCalendarClient();

  const description = [notes, "Scheduled via Idea Scheduler"].filter(Boolean).join("\n\n");

  const event = await calendar.events.insert({
    calendarId: "primary",
    requestBody: {
      summary: `Work on idea: ${title}`,
      description,
      start: { dateTime: start },
      end: { dateTime: end },
    },
  });

  return {
    eventId: event.data.id ?? "",
    htmlLink: event.data.htmlLink,
  };
}
