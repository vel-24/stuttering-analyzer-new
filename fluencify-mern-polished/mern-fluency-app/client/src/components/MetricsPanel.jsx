import { metricRows, scoreBand } from "../utils/metrics.js";

export default function MetricsPanel({ breakdown, score }) {
  const rows = metricRows(breakdown);
  if (!rows.length) return null;
  return (
    <div className="metrics-panel">
      <h3>What your metrics mean</h3>
      {typeof score === "number" && (
        <p className="muted">Overall: <strong>{score}</strong> ({scoreBand(score)}). The score combines the seven areas below, weighted by importance. Treat it as a guide for reflection, not a diagnosis.</p>
      )}
      <div className="metric-list">
        {rows.map((m) => (
          <div className="metric-row" key={m.key}>
            <div className="metric-top">
              <strong>{m.label}</strong>
              <span className={`band band-${m.band.id}`}>{m.band.text} · {m.pct}%</span>
            </div>
            <div className="metric-bar"><div className={`band-fill-${m.band.id}`} style={{ width: `${m.pct}%` }} /></div>
            <p className="muted">{m.meaning} <em>Counts for {m.weight}% of the score{m.lostPoints > 0 ? `; costs you ${m.lostPoints} points here` : ""}.</em></p>
          </div>
        ))}
      </div>
    </div>
  );
}
