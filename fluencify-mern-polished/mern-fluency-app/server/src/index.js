
import "dotenv/config";
import express from "express";
import cors from "cors";
import morgan from "morgan";
import rateLimit from "express-rate-limit";

import { connectDB } from "./config/db.js";
import authRoutes from "./routes/auth.js";
import analyzeRoutes from "./routes/analyze.js";
import historyRoutes from "./routes/history.js";
import adminRoutes from "./routes/admin.js";

const app = express();

app.set("trust proxy", 1);

// Allowed frontend origins
// Defaults plus any origins listed in CLIENT_ORIGIN (comma-separated, no trailing slash)
const allowedOrigins = [
  "https://stuttering-analyzer-new.vercel.app",
  "https://stuttering-analyzer-new-7iud.vercel.app",
  "http://localhost:5173",
  ...(process.env.CLIENT_ORIGIN || "")
    .split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter(Boolean),
];

// CORS configuration
app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true
  })
);

app.use(express.json());
app.use(morgan("dev"));

// Root endpoint
app.get("/", (_req, res) => {
  res.status(200).json({
    status: "success",
    message: "Fluency Analyzer API is running",
    version: "1.0.0"
  });
});

// Health check
app.get("/api/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

// Authentication rate limiter
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50
});

// Stricter limits on the password-reset endpoints
app.use("/api/auth/forgot-password", rateLimit({ windowMs: 15 * 60 * 1000, max: 5 }));
app.use("/api/auth/reset-password", rateLimit({ windowMs: 15 * 60 * 1000, max: 10 }));

app.use("/api/auth", authLimiter, authRoutes);

// Analysis rate limiter
const analyzeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 100
});

app.use("/api/analyze", analyzeLimiter, analyzeRoutes);

// History routes
app.use("/api/history", historyRoutes);

// Trial summary (admin only)
app.use("/api/admin", adminRoutes);

// Global error handler
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({
    error: "Internal server error"
  });
});

const PORT = process.env.PORT || 5000;

// Connect MongoDB and start server
connectDB()
  .then(() => {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server listening on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to connect to MongoDB:", err.message);
    process.exit(1);
  });
