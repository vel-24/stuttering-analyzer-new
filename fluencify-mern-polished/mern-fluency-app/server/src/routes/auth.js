import { Router } from "express";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Attempt from "../models/Attempt.js";
import { requireAuth } from "../middleware/auth.js";
import { ah } from "../utils/asyncHandler.js";

const router = Router();

function signToken(user) {
  return jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
}

export function adminEmails() {
  return (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

// User object sent to the client (adds the isAdmin flag used to show the trial dashboard link)
function publicUser(user) {
  return { ...user.toJSON(), isAdmin: adminEmails().includes(user.email) };
}

// SIGNUP
router.post("/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: "name, email and password are required" });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });

    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists" });
    }

    const passwordHash = await User.hashPassword(password);
    const user = await User.create({ name, email: normalizedEmail, passwordHash });

    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    console.error("Signup error:", err.message);
    res.status(500).json({ error: "Signup failed" });
  }
});

// LOGIN
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "email and password are required" });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });

    if (!user || !(await user.verifyPassword(password))) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    res.json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    console.error("Login error:", err.message);
    res.status(500).json({ error: "Login failed" });
  }
});

// CURRENT USER
router.get(
  "/me",
  requireAuth,
  ah(async (req, res) => {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({ user: publicUser(user) });
  })
);

// UPDATE PROFILE (name, weekly practice goal)
router.patch(
  "/me",
  requireAuth,
  ah(async (req, res) => {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: "User not found" });

    const { name, weeklyGoal } = req.body || {};
    if (name !== undefined) {
      const clean = String(name).trim();
      if (!clean || clean.length > 80) {
        return res.status(400).json({ error: "Name must be 1 to 80 characters" });
      }
      user.name = clean;
    }
    if (weeklyGoal !== undefined) {
      const goal = Number(weeklyGoal);
      if (!Number.isInteger(goal) || goal < 1 || goal > 7) {
        return res.status(400).json({ error: "Weekly goal must be a whole number from 1 to 7 (practice days per week)" });
      }
      user.weeklyGoal = goal;
    }
    await user.save();
    res.json({ user: publicUser(user) });
  })
);

// CHANGE PASSWORD (logged in)
router.post(
  "/change-password",
  requireAuth,
  ah(async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: "currentPassword and newPassword are required" });
    }
    if (String(newPassword).length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: "User not found" });
    if (!(await user.verifyPassword(String(currentPassword)))) {
      return res.status(401).json({ error: "Current password is incorrect" });
    }
    user.passwordHash = await User.hashPassword(String(newPassword));
    await user.save();
    res.json({ message: "Password changed" });
  })
);

// DELETE ACCOUNT AND ALL ITS ATTEMPTS (requires the password)
router.delete(
  "/me",
  requireAuth,
  ah(async (req, res) => {
    const { password } = req.body || {};
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: "User not found" });
    if (!password || !(await user.verifyPassword(String(password)))) {
      return res.status(401).json({ error: "Password is incorrect" });
    }
    await Attempt.deleteMany({ user: user._id });
    await User.deleteOne({ _id: user._id });
    res.status(204).end();
  })
);

export default router;
