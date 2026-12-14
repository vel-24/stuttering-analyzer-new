// How sure the model is about a segment, from its disfluency probability.
// The deployed classifier flags a segment as disfluent when p >= THRESHOLD (0.44, chosen on validation data).
// Probabilities close to that line are the ones most likely to be wrong, so they are shown as "Uncertain".
export const THRESHOLD = 0.44;
export const BAND = 0.15;

export function segmentConfidence(seg) {
  const p = seg?.p_disfluent;
  if (typeof p !== "number") return { level: "unknown", text: "n/a" };
  const d = Math.abs(p - THRESHOLD);
  if (d < BAND) return { level: "uncertain", text: "Uncertain" };
  if (d < BAND * 2) return { level: "moderate", text: "Moderate" };
  return { level: "high", text: "High" };
}

export function confidenceSummary(segments = []) {
  const list = segments.filter((s) => typeof s.p_disfluent === "number");
  const uncertain = list.filter((s) => segmentConfidence(s).level === "uncertain").length;
  return { total: list.length, uncertain };
}
