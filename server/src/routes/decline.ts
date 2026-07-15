import { Router, type NextFunction, type Request, type Response } from "express";
import { getDeclineLog, runAutoDecline } from "../decline.js";
import { isAuthenticated } from "../google.js";

const router = Router();

async function requireAuth(_req: Request, res: Response, next: NextFunction) {
  if (!(await isAuthenticated())) {
    res.status(401).json({ error: "Not connected to Google Calendar" });
    return;
  }
  next();
}

router.get("/log", requireAuth, async (_req, res) => {
  try {
    const log = await getDeclineLog();
    res.json({ log });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/run", requireAuth, async (_req, res) => {
  try {
    const result = await runAutoDecline({ force: true });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
