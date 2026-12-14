import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../api/client.js";
import { downloadText, toCsv } from "../utils/stats.js";
import { attemptName } from "../utils/naming.js";
import AudioTimeline from "../components/AudioTimeline.jsx";
import ReliabilityNotice from "../components/ReliabilityNotice.jsx";
import ConfidenceNotice from "../components/ConfidenceNotice.jsx";
import { segmentConfidence } from "../utils/confidence.js";
import MetricsPanel from "../components/MetricsPanel.jsx";
import Insights from "../components/Insights.jsx";
import { buildInsights } from "../utils/insights.js";
import { downloadReport } from "../utils/report.js";

const LABEL_COLORS = {
  Fluent: "#0b8a6c",
  Block: "#d6384f",
  Prolongation: "#d98a1f",
  Repetition: "#8a4fd6",
  Interjection: "#2f7fd0",
};

export default function AttemptDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [attempt, setAttempt] = useState(null);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [insights, setInsights] = useState([]);
  const [pdfBusy, setPdfBusy] = useState(false);

  useEffect(() => {
    api
      .get(`/history/${id}`)
      .then(({ data }) => {
        setAttempt(data);
        setTitle(data.title || "");
        api.get("/history").then((r) => setInsights(buildInsights(data, r.data))).catch(() => setInsights(buildInsights(data, [])));
      })
      .catch((err) => setError(err.response?.data?.error || "Could not load this attempt"));
  }, [id]);

  async function saveTitle(e) {
    e.preventDefault();
    setSaved("");
    try {
      const { data } = await api.patch(`/history/${id}`, { title });
      setAttempt(data);
      setSaved("Saved");
    } catch (err) {
      setError(err.response?.data?.error || "Could not save the name");
    }
  }

  async function remove() {
    if (!window.confirm("Delete this attempt? This cannot be undone.")) return;
    try {
      await api.delete(`/history/${id}`);
      navigate("/history");
    } catch (err) {
      setError(err.response?.data?.error || "Could not delete this attempt");
    }
  }

  function exportCsv() {
    const rows = [
      ["Attempt", attemptName(attempt, attempt.attemptNumber)],
      ["Date", new Date(attempt.createdAt).toISOString()],
      ["Fluency score", attempt.fluencyScore],
      ["Dominant issue", attempt.summary?.dominantIssue || "none"],
      ["Duration (s)", attempt.summary?.durationSec ?? ""],
      [],
      ["Start (s)", "End (s)", "Label", "P(disfluent)", "Speech rate", "Pause CV"],
      ...(attempt.segments || []).map((s) => [s.start, s.end, s.label, s.p_disfluent?.toFixed?.(3) ?? s.p_disfluent, s.speech_rate, s.pause_cv]),
    ];
    downloadText(`attempt-${id}.csv`, toCsv(rows));
  }

  if (error && !attempt) {
    return (
      <div className="container">
        <div className="card"><div className="error">{error}</div><Link to="/history">Back to history</Link></div>
      </div>
    );
  }
  if (!attempt) return <div className="container"><p className="muted">Loading...</p></div>;

  const segments = attempt.segments || [];
  const total = segments.length ? segments[segments.length - 1].end - segments[0].start : 0;

  return (
    <div className="container">
      <p className="no-print"><Link to="/history">← Back to history</Link></p>
      <div className="card">
        <div className="card-head">
          <div>
            <h2>{attemptName(attempt, attempt.attemptNumber)}</h2>
            <p className="muted">{new Date(attempt.createdAt).toLocaleString()}</p>
          </div>
          <div className="score-circle"><strong>{attempt.fluencyScore}</strong><span>fluency score</span></div>
        </div>

        {attempt.stub && <div className="notice notice-error"><span>!</span><div><strong>Demo result</strong> This attempt used demo data, not a real model prediction.</div></div>}
        {error && <div className="error">{error}</div>}

        <div className="result-stats">
          <div><span>Segments reviewed</span><strong>{attempt.summary?.totalSegments ?? "—"}</strong></div>
          <div><span>Audio duration</span><strong>{attempt.summary?.durationSec != null ? `${attempt.summary.durationSec}s` : "—"}</strong></div>
          <div><span>Most frequent pattern</span><strong>{attempt.summary?.dominantIssue || "None detected"}</strong></div>
        </div>

        <ReliabilityNotice summary={attempt.summary} />

        {segments.length > 0 && attempt.waveform?.length > 0 && <AudioTimeline peaks={attempt.waveform} segments={segments} />}

        {segments.length > 0 && (
          <>
            <h3>Timeline</h3>
            <div className="timeline" role="img" aria-label="Timeline of analysed segments">
              {segments.map((s, i) => (
                <div
                  key={i}
                  className="timeline-seg"
                  style={{ flex: Math.max(0.2, s.end - s.start), background: LABEL_COLORS[s.label] || "#8a93a6" }}
                  title={`${s.start}s – ${s.end}s: ${s.label}`}
                />
              ))}
            </div>
            <div className="legend">
              {[...new Set(segments.map((s) => s.label))].map((l) => (
                <span key={l}><i style={{ background: LABEL_COLORS[l] || "#8a93a6" }} /> {l}</span>
              ))}
              <span className="muted">Total {total.toFixed(1)}s</span>
            </div>
            <ConfidenceNotice segments={segments} />
            <div className="table-scroll">
              <table>
                <thead><tr><th>Time</th><th>Result</th><th>Disfluency probability</th><th>Confidence</th></tr></thead>
                <tbody>
                  {segments.map((s, i) => (
                    <tr key={i}>
                      <td>{s.start}s – {s.end}s</td>
                      <td>{s.label}</td>
                      <td>{typeof s.p_disfluent === "number" ? `${Math.round(s.p_disfluent * 100)}%` : "—"}</td>
                      <td>{segmentConfidence(s).text}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <MetricsPanel breakdown={attempt.scoreBreakdown} score={attempt.fluencyScore} />
        <Insights items={insights} />

        <form className="rename-form no-print" onSubmit={saveTitle}>
          <label>Name this attempt (optional)</label>
          <div className="inline-row">
            <input type="text" value={title} maxLength={80} onChange={(e) => { setTitle(e.target.value); setSaved(""); }} placeholder="e.g. Reading practice, day 3" />
            <button className="primary" type="submit">Save</button>
          </div>
          {saved && <span className="muted">{saved}</span>}
        </form>

        <div className="action-row no-print">
          <button className="secondary-button small" type="button" onClick={exportCsv}>Download CSV</button>
          <button className="secondary-button small" type="button" disabled={pdfBusy} onClick={async () => { setPdfBusy(true); try { await downloadReport(attempt, insights, attemptName(attempt, attempt.attemptNumber)); } finally { setPdfBusy(false); } }}>{pdfBusy ? "Preparing…" : "Download PDF report"}</button>
          <button className="danger-button small" type="button" onClick={remove}>Delete attempt</button>
        </div>
        <p className="disclaimer">This report supports self-reflection and is not a clinical diagnosis.</p>
      </div>
    </div>
  );
}
