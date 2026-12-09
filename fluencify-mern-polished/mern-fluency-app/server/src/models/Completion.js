import mongoose from "mongoose";

// One document per user per day per daily-challenge task.
const completionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    day: { type: String, required: true },    // local calendar day chosen by the client, YYYY-MM-DD
    taskId: { type: String, required: true, maxlength: 40 },
    source: { type: String, enum: ["recording", "manual"], default: "manual" },
  },
  { timestamps: true }
);
completionSchema.index({ user: 1, day: 1, taskId: 1 }, { unique: true });

export default mongoose.model("Completion", completionSchema);
