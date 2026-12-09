import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import api from "../api/client.js";

export default function Admin() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/admin/summary")
      .then(({ data }) => setData(data))
      .catch((err) =>
        setError(err.response?.status === 403 ? "You are not authorized to view this page." : err.response?.data?.error || "Could not load the summary")
      );
  }, []);

  if (error) return <div className="container"><div className="card"><div className="error">{error}</div></div></div>;
  if (!data) return <div className="container"><p className="muted">Loading...</p></div>;

  const chart = data.attemptsPerDay.map((d) => ({ ...d, label: d.date.slice(5) }));

  return (
    <div className="container">
      <div className="card">
        <h2>Trial summary</h2>
        <p className="muted">Totals only. No recordings, names or emails are shown here.</p>
        <div className="stat-grid">
          <div className="stat-tile"><span>Registered users</span><strong>{data.totalUsers}</strong></div>
          <div className="stat-tile"><span>Users who analysed</span><strong>{data.usersWithAttempts}</strong></div>
          <div className="stat-tile"><span>Total attempts</span><strong>{data.totalAttempts}</strong></div>
          <div className="stat-tile"><span>Average score</span><strong>{data.averageScore ?? "—"}</strong></div>
          <div className="stat-tile"><span>Lowest score</span><strong>{data.minScore ?? "—"}</strong></div>
          <div className="stat-tile"><span>Highest score</span><strong>{data.maxScore ?? "—"}</strong></div>
        </div>
        {data.demoAttempts > 0 && <p className="muted">{data.demoAttempts} attempt(s) used demo data and are excluded from the score figures.</p>}
        <h3>Attempts per day (last 14 days)</h3>
        <div className="chart-wrap">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={chart} margin={{ left: -20 }}>
              <XAxis dataKey="label" stroke="#5f6b80" fontSize={11} />
              <YAxis allowDecimals={false} stroke="#5f6b80" fontSize={12} />
              <Tooltip contentStyle={{ background: "#fff", border: "1px solid #dfe3ee", color: "#1b2030" }} />
              <Bar dataKey="attempts" fill="#5566e6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
