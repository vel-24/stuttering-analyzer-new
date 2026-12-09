import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import User from "../models/User.js";
import Attempt from "../models/Attempt.js";
import { ah } from "../utils/asyncHandler.js";
import { adminEmails } from "./auth.js";

const router = Router();

// Only users whose email is listed in ADMIN_EMAILS may read the trial summary.
const requireAdmin = ah(async (req, res, next) => {
  const user = await User.findById(req.userId);
  if (!user || !adminEmails().includes(user.email)) {
    return res.status(403).json({ error: "Not authorized" });
  }
  next();
});

// GET /api/admin/summary -> aggregate numbers only (no recordings, emails or names)
router.get(
  "/summary",
  requireAuth,
  requireAdmin,
  ah(async (_req, res) => {
    const [totalUsers, attempts] = await Promise.all([
      User.countDocuments({}),
      Attempt.find({}).select("user fluencyScore createdAt stub").limit(20000).lean(),
    ]);

    const real = attempts.filter((a) => !a.stub && typeof a.fluencyScore === "number");
    const scores = real.map((a) => a.fluencyScore);
    const average = scores.length ? scores.reduce((s, v) => s + v, 0) / scores.length : null;
    const usersWithAttempts = new Set(attempts.map((a) => String(a.user))).size;

    const perDay = {};
    const since = Date.now() - 14 * 86400000;
    for (const a of attempts) {
      const t = new Date(a.createdAt).getTime();
      if (t >= since) {
        const day = new Date(t).toISOString().slice(0, 10);
        perDay[day] = (perDay[day] || 0) + 1;
      }
    }
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const day = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      days.push({ date: day, attempts: perDay[day] || 0 });
    }

    res.json({
      totalUsers,
      usersWithAttempts,
      totalAttempts: attempts.length,
      demoAttempts: attempts.length - real.length,
      averageScore: average === null ? null : Math.round(average * 10) / 10,
      minScore: scores.length ? Math.min(...scores) : null,
      maxScore: scores.length ? Math.max(...scores) : null,
      attemptsPerDay: days,
    });
  })
);

export default router;
