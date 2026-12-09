import { useEffect, useMemo, useRef, useState } from "react";

export const LABEL_COLORS = {
  Fluent: "#0b8a6c",
  Block: "#d6384f",
  Prolongation: "#d98a1f",
  Repetition: "#8a4fd6",
  Interjection: "#2f7fd0",
};

const BARS = 160;
const H = 110;

// Waveform with the model's segments overlaid. Click a segment to play just that part of the recording.
// The audio only exists in the browser right after analysis; nothing is uploaded or stored.
export default function AudioTimeline({ file, audioUrl, segments = [] }) {
  const audioRef = useRef(null);
  const stopAtRef = useRef(null);
  const [peaks, setPeaks] = useState(null);
  const [duration, setDuration] = useState(0);
  const [selected, setSelected] = useState(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);

  const total = useMemo(() => {
    const end = segments.length ? segments[segments.length - 1].end : 0;
    return Math.max(duration, end) || 1;
  }, [duration, segments]);

  // Decode the audio to draw the waveform (falls back to a plain bar if the browser cannot decode it).
  useEffect(() => {
    let cancelled = false;
    setPeaks(null);
    if (!file) return undefined;
    (async () => {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        const ctx = new Ctx();
        const buf = await ctx.decodeAudioData(await file.arrayBuffer());
        ctx.close?.();
        const data = buf.getChannelData(0);
        const step = Math.max(1, Math.floor(data.length / BARS));
        const out = [];
        for (let i = 0; i < BARS; i++) {
          let max = 0;
          for (let j = i * step; j < Math.min(data.length, (i + 1) * step); j++) max = Math.max(max, Math.abs(data[j]));
          out.push(max);
        }
        const top = Math.max(...out, 0.001);
        if (!cancelled) { setPeaks(out.map((v) => v / top)); setDuration(buf.duration); }
      } catch {
        if (!cancelled) setPeaks([]);
      }
    })();
    return () => { cancelled = true; };
  }, [file]);

  function playSegment(i) {
    const a = audioRef.current;
    const s = segments[i];
    if (!a || !s) return;
    setSelected(i);
    stopAtRef.current = s.end;
    a.currentTime = s.start;
    a.play().catch(() => {});
  }

  function onTime() {
    const a = audioRef.current;
    setTime(a.currentTime);
    if (stopAtRef.current != null && a.currentTime >= stopAtRef.current) {
      a.pause();
      stopAtRef.current = null;
    }
  }

  const sel = selected != null ? segments[selected] : null;
  const pct = (t) => `${(t / total) * 100}%`;

  return (
    <div className="audio-timeline">
      <h3>Listen to your segments</h3>
      <p className="muted">Highlighted blocks mark suspected disfluencies. Click any segment to play it.</p>
      <div className="wave" style={{ height: H }}>
        <svg viewBox={`0 0 ${BARS} ${H}`} preserveAspectRatio="none" width="100%" height={H} aria-hidden="true">
          {(peaks && peaks.length ? peaks : Array(BARS).fill(0.08)).map((p, i) => (
            <rect key={i} x={i + 0.15} width="0.7" y={H / 2 - Math.max(1.5, (p * H) / 2 - 4)} height={Math.max(3, p * H - 8)} fill="#8a93a6" opacity="0.8" />
          ))}
        </svg>
        {segments.map((s, i) => {
          const disfluent = s.label !== "Fluent";
          const color = LABEL_COLORS[s.label] || "#8a93a6";
          return (
            <button
              key={i}
              type="button"
              className={`wave-seg ${disfluent ? "wave-seg-bad" : ""} ${selected === i ? "wave-seg-on" : ""}`}
              style={{ left: pct(s.start), width: pct(s.end - s.start), "--c": color }}
              onClick={() => playSegment(i)}
              aria-label={`Play ${s.label} segment from ${s.start} to ${s.end} seconds`}
              title={`${s.label} · ${s.start}s – ${s.end}s`}
            />
          );
        })}
        <div className="playhead" style={{ left: pct(Math.min(time, total)), opacity: playing || time > 0 ? 1 : 0 }} />
      </div>
      <div className="wave-axis"><span>0s</span><span>{(total / 2).toFixed(1)}s</span><span>{total.toFixed(1)}s</span></div>

      {sel ? (
        <div className="seg-info" style={{ borderLeftColor: LABEL_COLORS[sel.label] || "#8a93a6" }}>
          <strong>{sel.label}</strong>
          <span>{sel.start}s – {sel.end}s</span>
          {typeof sel.p_disfluent === "number" && <span>Disfluency probability {Math.round(sel.p_disfluent * 100)}%</span>}
        </div>
      ) : (
        <p className="muted">No segment selected yet.</p>
      )}
      <div className="legend">
        {[...new Set(segments.map((s) => s.label))].map((l) => <span key={l}><i style={{ background: LABEL_COLORS[l] || "#8a93a6" }} /> {l}</span>)}
      </div>
      <audio ref={audioRef} src={audioUrl} controls onTimeUpdate={onTime} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onLoadedMetadata={(e) => Number.isFinite(e.target.duration) && setDuration(e.target.duration)} />
    </div>
  );
}
