import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import api from "../api/client.js";
import { currentUser } from "../api/auth.js";
import { attemptsThisWeek, chartSeries, downloadText, practiceStreak, summarize, toCsv } from "../utils/stats.js";

export default function History() {
  const [attempts, setAttempts] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const goal = currentUser()?.weeklyGoal || 3;

  useEffect(() => {
    api
      .get("/history")
      .then(({ data }) => setAttempts(data))
      .catch((err) => setError(err.response?.data?.error || "Failed to load history"))
      .finally(() => setLoading(false));
  }, []);

  const stats = useMemo(() => summarize(attempts), [attempts]);
  const series = useMemo(() => chartSeries(attempts), [attempts]);
  const streak = useMemo(() => practiceStreak(attempts), [attempts]);
  const week = useMemo(() => attemptsThisWeek(attempts), [attempts]);
  const weekPct = Math.min(100, Math.round((week / goal) * 100));

  function exportCsv() {
    const rows = [["Date", "Name", "File", "Score", "Dominant issue", "Segments", "Duration (s)"]];
    attempts.forEach((a) =>
      rows.push([
        new Date(a.createdAt).toISOString(),
        a.title || "",
        a.originalFileName || "",
        a.fluencyScore,
        a.summary?.dominantIssue || "",
        a.summary?.totalSegments ?? "",
        a.summary?.durationSec ?? "",
      ])
    );
    downloadText("my-attempts.csv", toCsv(rows));
  }

  return (
    <div className="container">
      <div className="card">
        <h2>My progress</h2>
        {error && <div className="error">{error}</div>}
        {loading ? (
          <p className="muted">Loading...</p>
        ) : attempts.length === 0 ? (
          <p className="muted">No attempts yet. <Link to="/record">Record or upload one</Link> to start tracking your progress.</p>
        ) : (
          <>
            <div className="stat-grid">
              <div className="stat-tile"><span>Attempts</span><strong>{stats.count}</strong></div>
              <div className="stat-tile"><span>Average score</span><strong>{stats.average === null ? "—" : stats.average.toFixed(1)}</strong></div>
              <div className="stat-tile"><span>Best score</span><strong>{stats.best === null ? "—" : stats.best}</strong></div>
              <div className="stat-tile"><span>Practice streak</span><strong>{streak} {streak === 1 ? "day" : "days"}</strong></div>
            </div>

            {stats.trend !== null && (
              <p className="muted">
                Your last 3 scores are {Math.abs(stats.trend).toFixed(1)} points {stats.trend >= 0 ? "higher" : "lower"} than the 3 before them.
              </p>
            )}

            <div className="goal-box">
              <div className="goal-head">
                <strong>Weekly goal</strong>
                <span>{week} of {goal} {goal === 1 ? "session" : "sessions"} this week</span>
              </div>
              <div className="goal-bar"><div style={{ width: `${weekPct}%` }} /></div>
              <p className="muted">{week >= goal ? "Goal reached. Well done!" : "You can change your goal on the Profile page."}</p>
            </div>

            {series.length > 1 && (
              <div className="chart-wrap">
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={series} margin={{ left: -10, right: 12, top: 8 }}>
                    <CartesianGrid stroke="#e3e7f1" strokeDasharray="3 3" />
                    <XAxis dataKey="label" stroke="#5f6b80" fontSize={12} />
                    <YAxis domain={[0, 100]} stroke="#5f6b80" fontSize={12} />
                    <Tooltip contentStyle={{ background: "#fff", border: "1px solid #dfe3ee", color: "#1b2030" }} />
                    <Line type="monotone" dataKey="score" stroke="#5566e6" strokeWidth={2.5} dot={{ r: 3 }} name="Fluency score" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </>
        )}
      </div>

      {attempts.length > 0 && (
        <div className="card">
          <div className="card-head">
            <h2>My attempts</h2>
            <button className="secondary-button small" type="button" onClick={exportCsv}>Download CSV</button>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Name</th>
                  <th>Score</th>
                  <th>Dominant issue</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {attempts.map((a) => (
                  <tr key={a._id}>
                    <td>{new Date(a.createdAt).toLocaleString()}</td>
                    <td>{a.title || a.originalFileName || "recording.webm"}</td>
                    <td>{a.fluencyScore}</td>
                    <td>{a.summary?.dominantIssue || "—"}</td>
                    <td><Link to={`/attempts/${a._id}`}>Details</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
