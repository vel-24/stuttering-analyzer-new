import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client.js";
import { dailyTasks, dayString } from "../practiceData.js";
import { personalPlan, practiceStats } from "../utils/practice.js";

export default function Practice() {
  const [attempts, setAttempts] = useState([]);
  const [done, setDone] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const today = dayString();
  const tasks = useMemo(() => dailyTasks(), []);

  useEffect(() => {
    Promise.all([api.get("/history"), api.get("/practice")])
      .then(([h, p]) => { setAttempts(h.data); setDone(p.data); })
      .catch((err) => setError(err.response?.data?.error || "Could not load your practice data"))
      .finally(() => setLoading(false));
  }, []);

  const plan = useMemo(() => personalPlan(attempts), [attempts]);
  const stats = useMemo(() => practiceStats(done), [done]);
  const isDone = (id) => done.some((c) => c.day === today && c.taskId === id);
  const todayCount = tasks.filter((t) => isDone(t.id)).length;

  async function toggle(id) {
    setError("");
    try {
      if (isDone(id)) {
        await api.delete("/practice", { params: { day: today, taskId: id } });
        setDone((d) => d.filter((c) => !(c.day === today && c.taskId === id)));
      } else {
        await api.post("/practice", { day: today, taskId: id, source: "manual" });
        setDone((d) => [...d, { day: today, taskId: id, source: "manual" }]);
      }
    } catch (err) {
      setError(err.response?.data?.error || "Could not update this task");
    }
  }

  if (loading) return <div className="container"><p className="muted">Loading...</p></div>;

  return (
    <div className="container">
      <div className="card">
        <h2>Daily practice</h2>
        {error && <div className="error">{error}</div>}
        <div className="stat-grid">
          <div className="stat-tile"><span>Today</span><strong>{todayCount} of {tasks.length}</strong></div>
          <div className="stat-tile"><span>Practice streak</span><strong>{stats.streak} {stats.streak === 1 ? "day" : "days"}</strong></div>
          <div className="stat-tile"><span>Days this week</span><strong>{stats.weekDays} of 7</strong></div>
          <div className="stat-tile"><span>Tasks completed</span><strong>{stats.totalTasks}</strong></div>
        </div>
        <div className="week-strip" aria-label="Challenge days this week">
          {stats.week.map((d, i) => <span key={i} className={`${d.count ? "done" : ""} ${d.today ? "today" : ""}`}>{d.label}{d.count > 1 ? ` ·${d.count}` : ""}</span>)}
        </div>
      </div>

      <div className="card">
        <h2>Your personalised practice</h2>
        <p className="muted">
          {plan.basedOn
            ? `Based on your last ${plan.basedOn} reliable ${plan.basedOn === 1 ? "analysis" : "analyses"}. ${plan.allGood ? "Everything looks strong, so here is one area to keep sharp." : "These are the areas with the most room to grow."}`
            : "Analyse a recording of 10 seconds or longer to get exercises matched to your results."}
        </p>
        {plan.items.map((ex) => {
          const id = ex.key === "starter" ? "read-rainbow" : `focus-${ex.key}`;
          return (
            <div className="task-card" key={ex.key}>
              <div className="card-head">
                <div>
                  <span className="task-type">{ex.value != null ? `${ex.label} · ${Math.round(ex.value * 100)}%` : ex.label}</span>
                  <h3>{ex.title}</h3>
                </div>
                {isDone(id) && <span className="band band-good">Done today ✓</span>}
              </div>
              <p className="muted">{ex.why}</p>
              <ol className="steps">{ex.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
              <div className="action-row">
                <Link className="secondary-button small" to={`/record?task=${id}`}>Practise and record</Link>
                <button className="secondary-button small" type="button" onClick={() => toggle(id)}>{isDone(id) ? "Undo" : "Mark as done"}</button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="card">
        <h2>Today's speaking challenges</h2>
        <p className="muted">Four short tasks that change every day. Record your answer to get it analysed, or mark it done if you practised without recording.</p>
        {tasks.map((t) => (
          <div className={`task-card ${isDone(t.id) ? "task-done" : ""}`} key={t.id}>
            <div className="card-head">
              <div><span className="task-type">{t.type} · {t.target}</span><h3>{t.title}</h3></div>
              {isDone(t.id) && <span className="band band-good">Done ✓</span>}
            </div>
            {t.scene && <div className="scene" aria-hidden="true">{t.scene}</div>}
            <p><strong>{t.prompt}</strong></p>
            {t.body && <p className="muted">{t.body}</p>}
            <div className="action-row">
              <Link className="secondary-button small" to={`/record?task=${t.id}`}>Record this task</Link>
              <button className="secondary-button small" type="button" onClick={() => toggle(t.id)}>{isDone(t.id) ? "Undo" : "Mark as done"}</button>
            </div>
          </div>
        ))}
        <p className="disclaimer">Practice ideas are general suggestions for self-reflection, not therapy. A speech-language professional can give you a programme tailored to you.</p>
      </div>
    </div>
  );
}
