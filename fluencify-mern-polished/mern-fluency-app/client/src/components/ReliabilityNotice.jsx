import { reliability } from "../utils/metrics.js";

export default function ReliabilityNotice({ summary }) {
  const r = reliability(summary || {});
  if (!r.low) return null;
  return <div className="notice notice-warn" role="note"><span>!</span><div>{r.message}</div></div>;
}
