
import { Router } from "express";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const router = Router();

function signToken(user) {
  return jwt.sign(
    { sub: user._id.toString() },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "7d",
    }
  );
}

// SIGNUP
router.post("/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        error: "name, email and password are required",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        error: "Password must be at least 8 characters",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existing = await User.findOne({
      email: normalizedEmail,
    });

    if (existing) {
      return res.status(409).json({
        error: "An account with this email already exists",
      });
    }

    const passwordHash = await User.hashPassword(password);

    const user = await User.create({
      name,
      email: normalizedEmail,
      passwordHash,
    });

    const token = signToken(user);

    res.status(201).json({
      token,
      user,
    });
  } catch (err) {
    console.error("Signup error:", err.message);

    res.status(500).json({
      error: "Signup failed",
      detail: err.message,
    });
  }
});

// LOGIN
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        error: "email and password are required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({
      email: normalizedEmail,
    });

    // Temporary debugging logs
    console.log("Login email:", normalizedEmail);
    console.log("User found:", !!user);

    if (!user) {
      return res.status(401).json({
        error: "Invalid email or password",
      });
    }

    const isPasswordValid = await user.verifyPassword(password);

    console.log("Password verification:", isPasswordValid);

    if (!isPasswordValid) {
      return res.status(401).json({
        error: "Invalid email or password",
      });
    }

    const token = signToken(user);

    res.json({
      token,
      user,
    });
  } catch (err) {
    console.error("Login error:", err.message);

    res.status(500).json({
      error: "Login failed",
      detail: err.message,
    });
  }
});

export default router;
