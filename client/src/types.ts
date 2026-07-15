export interface TimePreferences {
  timezone: string;
  preferredDays: number[];
  startTime: string;
  endTime: string;
  sessionMinutes: number;
  lookaheadDays: number;
  maxSuggestions: number;
  autoDeclineEnabled: boolean;
  autoDeclineProtectPreferredHours: boolean;
  autoDeclineMessage: string;
}

export interface TimeSlot {
  start: string;
  end: string;
}

export interface AuthStatus {
  connected: boolean;
}

export interface ScheduleResult {
  eventId: string;
  htmlLink?: string | null;
}

export interface DeclineLogEntry {
  eventId: string;
  summary: string;
  start: string;
  end: string;
  declinedAt: string;
  reason: string;
}

export interface DeclineRunResult {
  checkedAt: string;
  declined: DeclineLogEntry[];
  skipped: number;
  message: string;
}
