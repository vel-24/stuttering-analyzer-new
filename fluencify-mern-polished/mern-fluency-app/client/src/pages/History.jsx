import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import api from "../api/client.js";
import { currentUser } from "../api/auth.js";
import { chartSeries, clampGoal, downloadText, practiceStreak, summarize, toCsv, weekProgress } from "../utils/stats.js";
import { attemptName } from "../utils/naming.js";

const PAGE_SIZE = 10;

export default function History() {
  const [attempts, setAttempts] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const goal = clampGoal(currentUser()?.weeklyGoal);
  const [page, setPage] = useState(1);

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
  const week = useMemo(() => weekProgress(attempts), [attempts]);
  const days = Math.min(week.practiceDays, goal);
  const weekPct = Math.round((days / goal) * 100);
  const pages = Math.max(1, Math.ceil(attempts.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const shown = attempts.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);
  const numberOf = (i) => attempts.length - ((cur - 1) * PAGE_SIZE + i);

  function exportCsv() {
    const rows = [["Date", "Name", "File", "Score", "Dominant issue", "Segments", "Duration (s)"]];
    attempts.forEach((a) =>
      rows.push([
        new Date(a.createdAt).toISOString(),
        attemptName(a, attempts.length - attempts.indexOf(a)),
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
                <span>{week.practiceDays} of {goal} practice {goal === 1 ? "day" : "days"} this week</span>
              </div>
              <div className="goal-bar"><div style={{ width: `${weekPct}%` }} /></div>
              <div className="week-strip" aria-label="Practice days this week">
                {week.days.map((d, i) => <span key={i} className={`${d.done ? "done" : ""} ${d.today ? "today" : ""}`}>{d.label}</span>)}
              </div>
              <p className="muted">
                {week.practiceDays >= goal ? "Goal reached. Well done!" : `${goal - week.practiceDays} more practice ${goal - week.practiceDays === 1 ? "day" : "days"} to reach your goal.`}
                {" "}{week.recordings} {week.recordings === 1 ? "recording" : "recordings"} this week (several on one day count as one day). Change your goal on the Profile page.
              </p>
            </div>

            {series.length > 1 && (
              <div className="chart-wrap">
                <ResponsiveContainer width="100%" height={260}>
                  <LineChart data={series} margin={{ left: -10, right: 12, top: 8, bottom: 14 }}>
                    <CartesianGrid stroke="#e3e7f1" strokeDasharray="3 3" />
                    <XAxis dataKey="n" type="number" domain={[1, "dataMax"]} allowDecimals={false} tickCount={Math.min(series.length, 8)} stroke="#5f6b80" fontSize={12} label={{ value: "Attempt number", position: "insideBottom", offset: -2, fontSize: 12, fill: "#5f6b80" }} height={44} />
                    <YAxis domain={[0, 100]} stroke="#5f6b80" fontSize={12} />
                    <Tooltip labelFormatter={(n, p) => `Attempt #${n}${p?.[0]?.payload?.when ? " · " + p[0].payload.when : ""}`} contentStyle={{ background: "#fff", border: "1px solid #dfe3ee", color: "#1b2030" }} />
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
                {shown.map((a, i) => (
                  <tr key={a._id}>
                    <td>{new Date(a.createdAt).toLocaleString()}</td>
                    <td>{attemptName(a, numberOf(i))}</td>
                    <td>{a.fluencyScore}</td>
                    <td>{a.summary?.dominantIssue || "—"}</td>
                    <td><Link to={`/attempts/${a._id}`}>Details</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pages > 1 && (
            <div className="pager">
              <button className="secondary-button small" type="button" disabled={cur === 1} onClick={() => setPage(cur - 1)}>‹ Prev</button>
              {Array.from({ length: pages }, (_, k) => k + 1).filter((n) => n === 1 || n === pages || Math.abs(n - cur) <= 1).map((n, k, arr) => (
                <span key={n}>{k > 0 && n - arr[k - 1] > 1 ? "… " : ""}<button className={`secondary-button small ${n === cur ? "current" : ""}`} type="button" onClick={() => setPage(n)}>{n}</button></span>
              ))}
              <button className="secondary-button small" type="button" disabled={cur === pages} onClick={() => setPage(cur + 1)}>Next ›</button>
            </div>
          )}
          <p className="muted">Showing {(cur - 1) * PAGE_SIZE + 1}–{Math.min(cur * PAGE_SIZE, attempts.length)} of {attempts.length}</p>
        </div>
      )}
    </div>
  );
}
