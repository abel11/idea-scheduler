import { google } from "googleapis";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import type { StoredTokens } from "./types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TOKENS_PATH = path.join(__dirname, "..", ".tokens.json");

const SCOPES = [
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.freebusy",
];

export function getOAuth2Client() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = `http://localhost:${process.env.PORT || 3001}/auth/google/callback`;

  if (!clientId || !clientSecret) {
    throw new Error("Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET in .env");
  }

  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

export function getAuthUrl(): string {
  const oauth2Client = getOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: SCOPES,
  });
}

export async function loadTokens(): Promise<StoredTokens | null> {
  try {
    const raw = await fs.readFile(TOKENS_PATH, "utf-8");
    return JSON.parse(raw) as StoredTokens;
  } catch {
    return null;
  }
}

export async function saveTokens(tokens: StoredTokens): Promise<void> {
  await fs.writeFile(TOKENS_PATH, JSON.stringify(tokens, null, 2));
}

export async function isAuthenticated(): Promise<boolean> {
  const tokens = await loadTokens();
  return Boolean(tokens?.refresh_token || tokens?.access_token);
}

export async function getAuthenticatedClient() {
  const oauth2Client = getOAuth2Client();
  const tokens = await loadTokens();

  if (!tokens) {
    throw new Error("Not authenticated with Google Calendar");
  }

  oauth2Client.setCredentials(tokens as Parameters<typeof oauth2Client.setCredentials>[0]);

  oauth2Client.on("tokens", async (newTokens) => {
    const existing = (await loadTokens()) ?? {};
    await saveTokens({ ...existing, ...newTokens });
  });

  return oauth2Client;
}

export async function exchangeCodeForTokens(code: string): Promise<void> {
  const oauth2Client = getOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);
  const existing = (await loadTokens()) ?? {};
  await saveTokens({ ...existing, ...tokens });
}

export async function getCalendarClient() {
  const auth = await getAuthenticatedClient();
  return google.calendar({ version: "v3", auth });
}
