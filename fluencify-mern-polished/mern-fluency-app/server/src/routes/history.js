import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth } from "../middleware/auth.js";
import Attempt from "../models/Attempt.js";
import { ah } from "../utils/asyncHandler.js";

const router = Router();

const validId = (id) => mongoose.isValidObjectId(id);

// GET /api/history  -> list the current user's past attempts, newest first (segments omitted to keep it light)
router.get(
  "/",
  requireAuth,
  ah(async (req, res) => {
    const attempts = await Attempt.find({ user: req.userId })
      .select("-segments")
      .sort({ createdAt: -1 })
      .limit(500);
    res.json(attempts);
  })
);

// GET /api/history/:id -> a single attempt's full detail (segments, breakdown)
router.get(
  "/:id",
  requireAuth,
  ah(async (req, res) => {
    if (!validId(req.params.id)) return res.status(404).json({ error: "Attempt not found" });
    const attempt = await Attempt.findOne({ _id: req.params.id, user: req.userId });
    if (!attempt) return res.status(404).json({ error: "Attempt not found" });
    // 1-based position of this attempt among the user's attempts (oldest = 1)
    const attemptNumber = await Attempt.countDocuments({ user: req.userId, createdAt: { $lte: attempt.createdAt } });
    res.json({ ...attempt.toObject(), attemptNumber });
  })
);

// PATCH /api/history/:id -> give an attempt a label (empty string clears it)
router.patch(
  "/:id",
  requireAuth,
  ah(async (req, res) => {
    if (!validId(req.params.id)) return res.status(404).json({ error: "Attempt not found" });
    const title = String(req.body?.title ?? "").trim();
    if (title.length > 80) return res.status(400).json({ error: "Title can be at most 80 characters" });
    const attempt = await Attempt.findOne({ _id: req.params.id, user: req.userId });
    if (!attempt) return res.status(404).json({ error: "Attempt not found" });
    attempt.title = title || undefined;
    await attempt.save();
    res.json(attempt);
  })
);

// DELETE /api/history/:id
router.delete(
  "/:id",
  requireAuth,
  ah(async (req, res) => {
    if (!validId(req.params.id)) return res.status(404).json({ error: "Attempt not found" });
    const result = await Attempt.deleteOne({ _id: req.params.id, user: req.userId });
    if (result.deletedCount === 0) return res.status(404).json({ error: "Attempt not found" });
    res.status(204).end();
  })
);

export default router;
