import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import type { TimePreferences } from "./types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PREFS_PATH = path.join(__dirname, "..", "data", "preferences.json");
const DATA_DIR = path.join(__dirname, "..", "data");

function getDefaultPreferences(): TimePreferences {
  return {
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    preferredDays: [1, 2, 3, 4, 5],
    startTime: "09:00",
    endTime: "18:00",
    sessionMinutes: 60,
    lookaheadDays: 7,
    maxSuggestions: 5,
    autoDeclineEnabled: false,
    autoDeclineProtectPreferredHours: false,
    autoDeclineMessage:
      "Declined automatically — this conflicts with protected focus time (Idea Scheduler).",
  };
}

export async function getPreferences(): Promise<TimePreferences> {
  try {
    const raw = await fs.readFile(PREFS_PATH, "utf-8");
    return { ...getDefaultPreferences(), ...JSON.parse(raw) };
  } catch {
    return getDefaultPreferences();
  }
}

export async function savePreferences(prefs: Partial<TimePreferences>): Promise<TimePreferences> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const current = await getPreferences();
  const updated = { ...current, ...prefs };
  await fs.writeFile(PREFS_PATH, JSON.stringify(updated, null, 2));
  return updated;
}
