import { METRICS } from "./metrics.js";
import { reliability } from "./metrics.js";
import { realAttempts } from "./stats.js";
import { EXERCISES, STARTER, dayString } from "../practiceData.js";

// Average each metric over the user's most recent reliable, real attempts and pick the weakest areas
// (largest weighted loss). Returns exercises for up to `n` areas.
export function personalPlan(attempts, n = 2) {
  const recent = realAttempts(attempts)
    .filter((a) => a.scoreBreakdown && !reliability(a.summary || {}).low)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);
  if (!recent.length) return { basedOn: 0, items: [{ key: "starter", ...STARTER, value: null, label: "Getting started" }] };

  const avg = (k) => recent.reduce((s, a) => s + (a.scoreBreakdown[k] ?? 1), 0) / recent.length;
  const ranked = METRICS.map((m) => ({ m, value: avg(m.key) }))
    .filter((r) => EXERCISES[r.m.key])
    .sort((a, b) => b.m.weight * (1 - b.value) - a.m.weight * (1 - a.value));
  const weak = ranked.filter((r) => r.value < 0.9).slice(0, n);
  const chosen = weak.length ? weak : ranked.slice(0, 1);
  return {
    basedOn: recent.length,
    allGood: weak.length === 0,
    items: chosen.map((r) => ({ key: r.m.key, label: r.m.label, value: r.value, ...EXERCISES[r.m.key] })),
  };
}

// completions: [{day, taskId}]
export function practiceStats(completions, now = new Date()) {
  const days = new Set(completions.map((c) => c.day));
  let streak = 0;
  const cur = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days.has(dayString(cur))) cur.setDate(cur.getDate() - 1);
  while (days.has(dayString(cur))) { streak += 1; cur.setDate(cur.getDate() - 1); }

  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const week = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const key = dayString(d);
    week.push({ label: d.toLocaleDateString(undefined, { weekday: "short" }), count: completions.filter((c) => c.day === key).length, today: key === dayString(now) });
  }
  return { streak, totalTasks: completions.length, activeDays: days.size, week, weekDays: week.filter((w) => w.count > 0).length };
}
