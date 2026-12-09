import { METRICS, TIPS, scoreBand, reliability } from "./metrics.js";

const STEADY = 2; // points

// Deterministic, same-wording insights built only from the saved attempt and the user's previous reliable attempts.
// `previous` = other attempts (any order) with fluencyScore; only real, non-short, earlier ones are compared.
export function buildInsights(attempt, previous = []) {
  const out = [];
  const score = attempt.fluencyScore;
  const rel = reliability(attempt.summary || {});
  out.push({ kind: "overall", text: `Your fluency score is ${score} (${scoreBand(score)}).` });

  if (rel.low) out.push({ kind: "reliability", text: "This recording is short, so treat the score as a rough guide only." });

  const t = new Date(attempt.createdAt).getTime();
  const prior = previous
    .filter((a) => a._id !== attempt._id && !a.stub && typeof a.fluencyScore === "number" && new Date(a.createdAt).getTime() < t && !reliability(a.summary || {}).low)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);
  if (prior.length && !rel.low) {
    const avg = prior.reduce((s, a) => s + a.fluencyScore, 0) / prior.length;
    const d = score - avg;
    const word = d > STEADY ? "higher than" : d < -STEADY ? "lower than" : "about the same as";
    out.push({ kind: "trend", text: `This is ${word} your average of ${avg.toFixed(1)} over your previous ${prior.length} reliable attempt${prior.length === 1 ? "" : "s"}${Math.abs(d) > STEADY ? ` (${d > 0 ? "+" : ""}${d.toFixed(1)})` : ""}.` });
  } else if (!rel.low) {
    out.push({ kind: "trend", text: "This is your first reliable attempt, so it becomes your baseline." });
  }

  const b = attempt.scoreBreakdown;
  if (b) {
    const rows = METRICS.filter((m) => typeof b[m.key] === "number");
    if (rows.length) {
      const strongest = rows.reduce((x, y) => (b[y.key] > b[x.key] ? y : x));
      const weakest = rows.reduce((x, y) => (y.weight * (1 - b[y.key]) > x.weight * (1 - b[x.key]) ? y : x));
      out.push({ kind: "strength", text: `Strongest area: ${strongest.label.toLowerCase()} (${Math.round(b[strongest.key] * 100)}%).` });
      if (b[weakest.key] < 0.95) out.push({ kind: "focus", text: `Focus area: ${weakest.label.toLowerCase()} (${Math.round(b[weakest.key] * 100)}%). ${TIPS[weakest.key]}` });
      else out.push({ kind: "focus", text: "No clear weak spot in this recording. Keep practising regularly to keep it that way." });
    }
  }
  return out;
}
