import { Router } from "express";
import { getPreferences, savePreferences } from "../preferences.js";
import type { TimePreferences } from "../types.js";

const router = Router();

router.get("/", async (_req, res) => {
  const prefs = await getPreferences();
  res.json(prefs);
});

router.put("/", async (req, res) => {
  try {
    const body = req.body as Partial<TimePreferences>;
    const updated = await savePreferences(body);
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

export default router;
