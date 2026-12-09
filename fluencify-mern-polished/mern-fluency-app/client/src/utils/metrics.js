// Plain-language interpretation of the seven fluency components (each 0-1, higher = better).
// Weights mirror the inference service (fluency.py).
export const METRICS = [
  { key: "speech_rate_stability", label: "Speech-rate stability", weight: 25, meaning: "How steady your speaking pace is from one part of the recording to the next." },
  { key: "block_frequency", label: "Blocks", weight: 20, meaning: "How rarely words get stuck with silent tension before they come out." },
  { key: "prolongation_ratio", label: "Prolongations", weight: 15, meaning: "How little of your speech is stretched out on a single sound." },
  { key: "repetition_rate", label: "Repetitions", weight: 15, meaning: "How rarely sounds, syllables or words are repeated." },
  { key: "pause_regularity", label: "Pause regularity", weight: 10, meaning: "How even and natural your pauses are." },
  { key: "smoothness", label: "Smoothness", weight: 10, meaning: "How continuous your speech flow is overall." },
  { key: "recovery_speed", label: "Recovery speed", weight: 5, meaning: "How quickly you carry on after a hesitation." },
];

export const TIPS = {
  speech_rate_stability: "Read aloud at a steady, slightly slower pace; a metronome or finger-tapping can help.",
  block_frequency: "Try easy onsets: breathe out gently, then start the word softly.",
  prolongation_ratio: "Practise light contacts and move smoothly from one sound to the next.",
  repetition_rate: "Pause briefly, slow down, and continue the word smoothly instead of restarting it.",
  pause_regularity: "Plan short, regular pauses at phrase boundaries.",
  smoothness: "Speak in short phrases with soft transitions between words.",
  recovery_speed: "After a stall, resume calmly and keep going rather than starting over.",
};

export function band(value) {
  if (value >= 0.8) return { id: "good", text: "Good" };
  if (value >= 0.5) return { id: "fair", text: "Fair" };
  return { id: "low", text: "Needs attention" };
}

export function scoreBand(score) {
  if (score >= 90) return "Very smooth";
  if (score >= 75) return "Mostly fluent";
  if (score >= 60) return "Some disfluency";
  return "Frequent disfluency";
}

export function metricRows(breakdown) {
  if (!breakdown) return [];
  return METRICS.filter((m) => typeof breakdown[m.key] === "number").map((m) => {
    const value = breakdown[m.key];
    return { ...m, value, pct: Math.round(value * 100), band: band(value), lostPoints: +(m.weight * (1 - value)).toFixed(1) };
  });
}

// Short recordings give few segments, which makes the score unreliable.
export const MIN_SECONDS = 10;
export const MIN_SEGMENTS = 3;

export function reliability({ durationSec, totalSegments }) {
  const reasons = [];
  if (typeof durationSec === "number" && durationSec < MIN_SECONDS) reasons.push(`only ${Math.round(durationSec)} seconds of audio`);
  if (typeof totalSegments === "number" && totalSegments < MIN_SEGMENTS) reasons.push(`only ${totalSegments} segment${totalSegments === 1 ? "" : "s"} analysed`);
  if (!reasons.length) return { low: false, message: "" };
  return {
    low: true,
    message: `Low reliability: this recording has ${reasons.join(" and ")}. Scores from very short clips tend to look better than they really are. Try reading a passage for 20 to 30 seconds for a more dependable result.`,
  };
}
