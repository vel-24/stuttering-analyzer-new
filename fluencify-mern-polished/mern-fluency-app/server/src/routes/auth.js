import { Router } from "express";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Attempt from "../models/Attempt.js";
import { requireAuth } from "../middleware/auth.js";
import { ah } from "../utils/asyncHandler.js";
import { sendMail, clientBaseUrl } from "../services/mailer.js";

const router = Router();

const RESET_TTL_MS = 30 * 60 * 1000;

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

const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");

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

// FORGOT PASSWORD: always answers the same way so it cannot be used to find out who has an account
router.post(
  "/forgot-password",
  ah(async (req, res) => {
    const generic = {
      message: "If an account exists for that email, a reset link has been sent.",
    };
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!email) return res.status(400).json({ error: "email is required" });

    const user = await User.findOne({ email });
    if (user) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      user.passwordResetTokenHash = sha256(rawToken);
      user.passwordResetExpires = new Date(Date.now() + RESET_TTL_MS);
      await user.save();

      const link = `${clientBaseUrl()}/reset-password?token=${rawToken}`;
      try {
        await sendMail({
          to: user.email,
          subject: "Reset your StutterSense password",
          text:
            `Hi ${user.name},\n\nUse this link to choose a new password (valid for 30 minutes):\n${link}\n\n` +
            "If you did not ask for this, you can ignore this email.",
          html:
            `<p>Hi ${user.name.replace(/[<>&]/g, "")},</p>` +
            `<p>Use this link to choose a new password (valid for 30 minutes):</p>` +
            `<p><a href="${link}">Reset my password</a></p>` +
            `<p>If you did not ask for this, you can ignore this email.</p>`,
        });
      } catch (err) {
        console.error("Reset email failed:", err.response?.data || err.message);
      }
    }
    res.json(generic);
  })
);

// RESET PASSWORD: token from the email link + new password
router.post(
  "/reset-password",
  ah(async (req, res) => {
    const { token, password } = req.body || {};
    if (!token || !password) {
      return res.status(400).json({ error: "token and password are required" });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }

    const user = await User.findOne({
      passwordResetTokenHash: sha256(String(token)),
      passwordResetExpires: { $gt: new Date() },
    });
    if (!user) {
      return res.status(400).json({ error: "This reset link is invalid or has expired" });
    }

    user.passwordHash = await User.hashPassword(String(password));
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    res.json({ message: "Password updated. You can now log in." });
  })
);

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
      if (!Number.isInteger(goal) || goal < 1 || goal > 21) {
        return res.status(400).json({ error: "Weekly goal must be a whole number from 1 to 21" });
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
