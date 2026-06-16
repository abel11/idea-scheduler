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

export interface AuthStatus {
  connected: boolean;
}

export interface ScheduleResult {
  eventId: string;
  htmlLink?: string | null;
}
