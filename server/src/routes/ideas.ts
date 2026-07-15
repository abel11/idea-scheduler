import { Router, type NextFunction, type Request, type Response } from "express";
import { runAutoDecline } from "../decline.js";
import { isAuthenticated } from "../google.js";
import { getPreferences } from "../preferences.js";
import { createCalendarEvent, findAvailableSlots } from "../slots.js";

const router = Router();

async function requireAuth(_req: Request, res: Response, next: NextFunction) {
  if (!(await isAuthenticated())) {
    res.status(401).json({ error: "Not connected to Google Calendar" });
    return;
  }
  next();
}

router.post("/suggest-slots", requireAuth, async (req, res) => {
  try {
    const { title } = req.body as { title?: string; notes?: string };

    if (!title?.trim()) {
      res.status(400).json({ error: "Title is required" });
      return;
    }

    const prefs = await getPreferences();
    const slots = await findAvailableSlots(prefs);
    res.json({ slots });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/schedule", requireAuth, async (req, res) => {
  try {
    const { title, notes, start, end } = req.body as {
      title?: string;
      notes?: string;
      start?: string;
      end?: string;
    };

    if (!title?.trim() || !start || !end) {
      res.status(400).json({ error: "Title, start, and end are required" });
      return;
    }

    const result = await createCalendarEvent(title.trim(), notes, start, end);

    const prefs = await getPreferences();
    if (prefs.autoDeclineEnabled) {
      try {
        await runAutoDecline();
      } catch (err) {
        console.error("Post-schedule auto-decline failed:", (err as Error).message);
      }
    }

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
