export interface TimePreferences {
  timezone: string;
  preferredDays: number[];
  startTime: string;
  endTime: string;
  sessionMinutes: number;
  lookaheadDays: number;
  maxSuggestions: number;
  /** When true, periodically decline invites that conflict with protected time. */
  autoDeclineEnabled: boolean;
  /** Also treat preferred work hours as protected (not only idea sessions). */
  autoDeclineProtectPreferredHours: boolean;
  /** Comment sent with declined RSVPs. */
  autoDeclineMessage: string;
}

export interface TimeSlot {
  start: string;
  end: string;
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

export interface StoredTokens {
  access_token?: string | null;
  refresh_token?: string | null;
  scope?: string | null;
  token_type?: string | null;
  expiry_date?: number | null;
}
