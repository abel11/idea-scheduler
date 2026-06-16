import { Router } from "express";
import {
  exchangeCodeForTokens,
  getAuthUrl,
  isAuthenticated,
} from "../google.js";

const router = Router();

router.get("/google", (_req, res) => {
  try {
    const url = getAuthUrl();
    res.redirect(url);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/google/callback", async (req, res) => {
  const code = req.query.code as string | undefined;
  const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";

  if (!code) {
    res.redirect(`${clientUrl}?auth=error`);
    return;
  }

  try {
    await exchangeCodeForTokens(code);
    res.redirect(`${clientUrl}?auth=success`);
  } catch {
    res.redirect(`${clientUrl}?auth=error`);
  }
});

router.get("/status", async (_req, res) => {
  const connected = await isAuthenticated();
  res.json({ connected });
});

export default router;
