import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import Completion from "../models/Completion.js";
import { ah } from "../utils/asyncHandler.js";

const router = Router();
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TASK = /^[a-z0-9-]{1,40}$/;

// GET /api/practice -> the user's completed challenge tasks (last 90 days)
router.get(
  "/",
  requireAuth,
  ah(async (req, res) => {
    const since = new Date(Date.now() - 100 * 86400000).toISOString().slice(0, 10);
    const items = await Completion.find({ user: req.userId, day: { $gte: since } }).select("day taskId source -_id").lean();
    res.json(items);
  })
);

// POST /api/practice { day, taskId, source } -> mark a task done (idempotent)
router.post(
  "/",
  requireAuth,
  ah(async (req, res) => {
    const { day, taskId, source } = req.body || {};
    if (!DAY.test(String(day))) return res.status(400).json({ error: "Invalid day" });
    if (!TASK.test(String(taskId))) return res.status(400).json({ error: "Invalid task" });
    const src = source === "recording" ? "recording" : "manual";
    await Completion.updateOne({ user: req.userId, day, taskId }, { $setOnInsert: { source: src } }, { upsert: true });
    res.status(201).json({ day, taskId, source: src });
  })
);

// DELETE /api/practice?day=...&taskId=... -> undo a completion
router.delete(
  "/",
  requireAuth,
  ah(async (req, res) => {
    const { day, taskId } = req.query;
    if (!DAY.test(String(day)) || !TASK.test(String(taskId))) return res.status(400).json({ error: "Invalid request" });
    await Completion.deleteOne({ user: req.userId, day, taskId });
    res.status(204).end();
  })
);

export default router;
