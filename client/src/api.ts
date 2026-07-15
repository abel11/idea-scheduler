import type {
  AuthStatus,
  DeclineLogEntry,
  DeclineRunResult,
  ScheduleResult,
  TimePreferences,
  TimeSlot,
} from "./types";

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...options?.headers },
    ...options,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed: ${res.status}`);
  }

  return res.json() as Promise<T>;
}

export function getAuthStatus(): Promise<AuthStatus> {
  return request<AuthStatus>("/auth/status");
}

export function getPreferences(): Promise<TimePreferences> {
  return request<TimePreferences>("/api/preferences");
}

export function savePreferences(prefs: Partial<TimePreferences>): Promise<TimePreferences> {
  return request<TimePreferences>("/api/preferences", {
    method: "PUT",
    body: JSON.stringify(prefs),
  });
}

export function suggestSlots(title: string, notes?: string): Promise<{ slots: TimeSlot[] }> {
  return request<{ slots: TimeSlot[] }>("/api/ideas/suggest-slots", {
    method: "POST",
    body: JSON.stringify({ title, notes }),
  });
}

export function scheduleIdea(
  title: string,
  start: string,
  end: string,
  notes?: string
): Promise<ScheduleResult> {
  return request<ScheduleResult>("/api/ideas/schedule", {
    method: "POST",
    body: JSON.stringify({ title, notes, start, end }),
  });
}

export function getDeclineLog(): Promise<{ log: DeclineLogEntry[] }> {
  return request<{ log: DeclineLogEntry[] }>("/api/decline/log");
}

export function runAutoDecline(): Promise<DeclineRunResult> {
  return request<DeclineRunResult>("/api/decline/run", { method: "POST" });
}
