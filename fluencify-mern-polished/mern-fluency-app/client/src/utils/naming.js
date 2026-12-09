const pad = (n) => String(n).padStart(2, "0");

// e.g. recording-20261209-0731.webm (local time)
export function recordingFileName(date = new Date(), ext = "webm") {
  return `recording-${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}.${ext}`;
}

export function extFromMime(mime = "") {
  if (mime.includes("mp4")) return "m4a";
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("wav")) return "wav";
  return "webm";
}

const GENERIC = /^(recording|audio|blob)\.(webm|ogg|m4a|wav|mp3)$/i;

// What to show for an attempt: user title > a meaningful stored filename > "Attempt #N - 9 Dec, 07:31"
export function attemptName(attempt, number) {
  if (attempt.title) return attempt.title;
  const f = attempt.originalFileName;
  if (f && !GENERIC.test(f)) return f;
  const d = new Date(attempt.createdAt);
  const when = `${d.getDate()} ${d.toLocaleString(undefined, { month: "short" })}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return number ? `Attempt #${number} – ${when}` : `Attempt – ${when}`;
}
