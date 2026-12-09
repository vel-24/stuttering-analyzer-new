// Progress numbers computed on the client from the attempts the API already returns.

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function realAttempts(attempts) {
  return attempts.filter((a) => !a.stub && typeof a.fluencyScore === "number");
}

// Number of consecutive days (ending today or yesterday) with at least one attempt
export function practiceStreak(attempts, now = new Date()) {
  const days = new Set(attempts.map((a) => dayKey(new Date(a.createdAt))));
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

// Practice days this week (Mon-Sun, local time): distinct days with at least one real attempt.
export function weekProgress(attempts, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const real = realAttempts(attempts);
  const days = [];
  let recordings = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const count = real.filter((a) => dayKey(new Date(a.createdAt)) === dayKey(d)).length;
    recordings += count;
    days.push({ label: d.toLocaleDateString(undefined, { weekday: "short" }), done: count > 0, today: dayKey(d) === dayKey(now), future: d > now && dayKey(d) !== dayKey(now) });
  }
  return { days, practiceDays: days.filter((d) => d.done).length, recordings };
}

export function clampGoal(g) {
  const n = Math.round(Number(g) || 3);
  return Math.min(7, Math.max(1, n));
}

export function summarize(attempts) {
  const real = realAttempts(attempts);
  const scores = real.map((a) => a.fluencyScore);
  const average = scores.length ? scores.reduce((s, v) => s + v, 0) / scores.length : null;
  const best = scores.length ? Math.max(...scores) : null;

  // newest first -> compare the 3 most recent with the 3 before them
  let trend = null;
  if (scores.length >= 4) {
    const recent = scores.slice(0, 3);
    const before = scores.slice(3, 6);
    const mean = (xs) => xs.reduce((s, v) => s + v, 0) / xs.length;
    trend = mean(recent) - mean(before);
  }
  return { count: attempts.length, average, best, trend };
}

// One point per real attempt, oldest first. x axis = attempt number (unique, never repeats); date is for the tooltip.
export function chartSeries(attempts) {
  return realAttempts(attempts)
    .slice()
    .reverse()
    .map((a, i) => ({
      n: i + 1,
      score: a.fluencyScore,
      when: new Date(a.createdAt).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
    }));
}

function csvCell(value) {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows) {
  return rows.map((r) => r.map(csvCell).join(",")).join("\n");
}

export function downloadText(filename, text, type = "text/csv") {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
