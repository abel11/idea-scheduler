export interface TimePreferences {
  timezone: string;
  preferredDays: number[];
  startTime: string;
  endTime: string;
  sessionMinutes: number;
  lookaheadDays: number;
  maxSuggestions: number;
}

export interface TimeSlot {
  start: string;
  end: string;
}

export interface StoredTokens {
  access_token?: string | null;
  refresh_token?: string | null;
  scope?: string | null;
  token_type?: string | null;
  expiry_date?: number | null;
}
