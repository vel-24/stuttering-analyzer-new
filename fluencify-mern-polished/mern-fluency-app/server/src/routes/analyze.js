
import { Router } from "express";
import multer from "multer";
import axios from "axios";
import FormData from "form-data";
import { requireAuth } from "../middleware/auth.js";
import Attempt from "../models/Attempt.js";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024,
  },
});

const VALID_MODELS = [
  "whisper_ft_head",
  "fusion_ft",
  "whisper_ft_only",
  "fusion",
  "whisper_only",
  "acoustic_only",
];

router.post(
  "/",
  requireAuth,
  upload.single("audio"),
  async (req, res) => {

    if (!req.file) {
      return res.status(400).json({
        error: "No audio file uploaded (field name must be 'audio')",
      });
    }

    const model = VALID_MODELS.includes(req.body.model)
      ? req.body.model
      : "whisper_ft_head";

    const ftSeed = Number.isInteger(Number(req.body.ftSeed))
      ? Number(req.body.ftSeed)
      : 0;

    try {

      console.log("========== ANALYSIS STARTED ==========");
      console.log("File:", req.file.originalname);
      console.log("File size:", req.file.size);
      console.log("File type:", req.file.mimetype);
      console.log("Selected model:", model);
      console.log("Fine-tuning seed:", ftSeed);

      const recent = await Attempt.find({
        user: req.userId,
      })
        .sort({ createdAt: -1 })
        .limit(5)
        .lean();

      const prior = recent
        .reverse()
        .map((a) => ({
          score: a.fluencyScore,
          components: a.scoreBreakdown,
        }));

      const form = new FormData();

      form.append("audio", req.file.buffer, {
        filename: req.file.originalname,
        contentType: req.file.mimetype,
      });

      form.append("model", model);
      form.append("ft_seed", String(ftSeed));
      form.append("prior", JSON.stringify(prior));

      const inferenceBase = process.env.INFERENCE_SERVICE_URL?.replace(
        /\/+$/,
        ""
      );

      if (!inferenceBase) {
        throw new Error("INFERENCE_SERVICE_URL is not configured");
      }

      const inferenceUrl = `${inferenceBase}/analyze`;

      console.log("Calling inference service:", inferenceUrl);
      console.log("Sending audio to Python inference service...");

      const startTime = Date.now();

      const { data: result } = await axios.post(
        inferenceUrl,
        form,
        {
          headers: {
            ...form.getHeaders(),
            ...(process.env.INFERENCE_API_KEY
              ? {
                  "X-API-Key": process.env.INFERENCE_API_KEY,
                }
              : {}),
          },

          maxBodyLength: Infinity,
          maxContentLength: Infinity,
          timeout: 240000,
        }
      );

      console.log(
        "Inference completed in:",
        ((Date.now() - startTime) / 1000).toFixed(2),
        "seconds"
      );

      console.log("Model used:", result.modelUsed);
      console.log("Stub result:", result.stub);

      const attempt = await Attempt.create({
        user: req.userId,
        originalFileName: req.file.originalname,
        model: result.modelUsed,
        fluencyScore: result.fluencyScore,
        scoreBreakdown: result.scoreBreakdown,
        segments: result.segments,
        summary: result.summary,
        feedback: result.feedback,
        stub: result.stub,
      });

      console.log("Analysis saved successfully:", attempt._id);
      console.log("========== ANALYSIS COMPLETED ==========");

      return res.status(201).json(attempt);

    } catch (err) {

      console.error("========== ANALYSIS ERROR ==========");

      console.error("Error message:", err.message);
      console.error("Error code:", err.code);

      if (err.response) {
        console.error(
          "Inference HTTP status:",
          err.response.status
        );

        console.error(
          "Inference response:",
          err.response.data
        );

        console.error(
          "Inference headers:",
          err.response.headers
        );

        console.error("====================================");

        return res.status(502).json({
          error: "Inference service error",
          detail: err.response.data,
          inferenceStatus: err.response.status,
        });
      }

      if (err.request) {
        console.error(
          "No response received from inference service"
        );
      }

      console.error("Full error:", err.stack);
      console.error("====================================");

      return res.status(500).json({
        error: "Analysis failed",
        detail: err.message,
        code: err.code || null,
      });
    }
  }
);

export default router;
