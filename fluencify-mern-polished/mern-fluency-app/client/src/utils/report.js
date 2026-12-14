import { segmentConfidence } from "./confidence.js";
import { metricRows, reliability, scoreBand } from "./metrics.js";
import { attemptName } from "./naming.js";

const pad = (n) => String(n).padStart(2, "0");

// Builds and downloads a PDF report for one attempt. jsPDF is loaded on demand to keep the main bundle small.
export async function downloadReport(attempt, insights = [], name) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 48;
  const maxW = W - M * 2;
  let y = M;

  const need = (h) => { if (y + h > H - M) { doc.addPage(); y = M; } };
  const text = (str, { size = 10.5, bold = false, color = [40, 46, 60], gap = 4, x = M, width = maxW } = {}) => {
    doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size).setTextColor(...color);
    const lines = doc.splitTextToSize(String(str), width);
    const lh = size * 1.35;
    lines.forEach((l) => { need(lh); doc.text(l, x, y + size); y += lh; });
    y += gap;
  };
  const heading = (str) => { need(34); y += 8; text(str, { size: 13, bold: true, color: [70, 85, 216], gap: 2 }); doc.setDrawColor(220, 224, 238).line(M, y, W - M, y); y += 8; };

  const d = new Date(attempt.createdAt || Date.now());
  const when = `${d.getDate()} ${d.toLocaleString("en", { month: "short" })} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const title = name || attemptName(attempt, attempt.attemptNumber);
  const s = attempt.summary || {};
  const rel = reliability(s);

  text("Fluency analysis report", { size: 20, bold: true, color: [27, 32, 48], gap: 2 });
  text(`${title}  ·  ${when}`, { size: 10.5, color: [95, 107, 128], gap: 10 });

  text(`Fluency score: ${attempt.fluencyScore}/100  (${scoreBand(attempt.fluencyScore)})`, { size: 16, bold: true, gap: 6 });
  if (attempt.stub) text("Demo result: this attempt used demo data, not a real model prediction.", { color: [196, 45, 68], bold: true });
  if (rel.low) text(rel.message, { color: [107, 74, 0] });

  heading("Summary");
  [
    ["Audio duration", s.durationSec != null ? `${s.durationSec} s` : "n/a"],
    ["Segments reviewed", s.totalSegments ?? "n/a"],
    ["Most frequent pattern", s.dominantIssue && s.dominantIssue !== "none" ? s.dominantIssue : "None detected"],
    ...Object.entries(s.counts || {}).map(([k, v]) => [`  ${k} segments`, v]),
  ].forEach(([k, v]) => { need(16); doc.setFont("helvetica", "normal").setFontSize(10.5).setTextColor(95, 107, 128).text(String(k), M, y + 10); doc.setTextColor(27, 32, 48).setFont("helvetica", "bold").text(String(v), M + 170, y + 10); y += 16; });

  if (attempt.waveform?.length && attempt.segments?.length) {
    heading("Waveform and suspected disfluencies");
    const h = 70;
    need(h + 40);
    const total = Math.max(attempt.segments[attempt.segments.length - 1].end, 0.1);
    doc.setFillColor(243, 245, 251).roundedRect(M, y, maxW, h, 6, 6, "F");
    const COL = { Block: [214, 56, 79], Prolongation: [217, 138, 31], Repetition: [138, 79, 214], Interjection: [47, 127, 208] };
    attempt.segments.forEach((g) => {
      const c = COL[g.label];
      if (!c) return;
      doc.setFillColor(...c.map((v) => Math.round(v + (255 - v) * 0.72)));
      doc.rect(M + (g.start / total) * maxW, y, ((g.end - g.start) / total) * maxW, h, "F");
      doc.setFillColor(...c).rect(M + (g.start / total) * maxW, y + h - 3, ((g.end - g.start) / total) * maxW, 3, "F");
    });
    const n = attempt.waveform.length;
    const bw = maxW / n;
    doc.setFillColor(138, 147, 166);
    attempt.waveform.forEach((p, i) => {
      const bh = Math.max(2, p * (h - 12));
      doc.rect(M + i * bw + bw * 0.15, y + (h - bh) / 2, Math.max(0.6, bw * 0.7), bh, "F");
    });
    y += h + 4;
    doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(95, 107, 128);
    doc.text("0 s", M, y + 8); doc.text(`${total.toFixed(1)} s`, W - M, y + 8, { align: "right" });
    y += 14;
    const used = [...new Set(attempt.segments.map((g) => g.label))].filter((l) => COL[l]);
    text(used.length ? `Highlighted: ${used.join(", ")}` : "No disfluent segments were highlighted.", { size: 9.5, color: [95, 107, 128] });
  }

  const rows = metricRows(attempt.scoreBreakdown);
  if (rows.length) {
    heading("Fluency metrics");
    rows.forEach((m) => {
      need(48);
      doc.setFont("helvetica", "bold").setFontSize(10.5).setTextColor(27, 32, 48).text(m.label, M, y + 10);
      doc.setFont("helvetica", "normal").text(`${m.band.text} · ${m.pct}%  (weight ${m.weight}%)`, W - M, y + 10, { align: "right" });
      y += 16;
      doc.setFillColor(232, 235, 244).roundedRect(M, y, maxW, 6, 3, 3, "F");
      const c = m.band.id === "good" ? [11, 138, 108] : m.band.id === "fair" ? [217, 138, 31] : [214, 56, 79];
      doc.setFillColor(...c).roundedRect(M, y, Math.max(4, maxW * m.value), 6, 3, 3, "F");
      y += 12;
      text(m.meaning, { size: 9.5, color: [95, 107, 128], gap: 6 });
    });
  }

  if (attempt.segments?.length) {
    heading("Segment results");
    need(16);
    doc.setFont("helvetica", "bold").setFontSize(9.5).setTextColor(95, 107, 128);
    doc.text("Time", M, y + 9); doc.text("Result", M + 130, y + 9); doc.text("Disfluency probability", M + 260, y + 9);
    y += 15;
    attempt.segments.forEach((g) => {
      need(14);
      doc.setFont("helvetica", "normal").setFontSize(9.5).setTextColor(40, 46, 60);
      doc.text(`${g.start}s – ${g.end}s`, M, y + 9); doc.text(String(g.label), M + 130, y + 9);
      doc.text(typeof g.p_disfluent === "number" ? `${Math.round(g.p_disfluent * 100)}% (${segmentConfidence(g).text})` : "n/a", M + 260, y + 9);
      y += 14;
    });
  }

  if (insights.length) {
    heading("Personalised feedback and recommendations");
    insights.forEach((it, i) => text(`${i + 1}. ${it.text}`, { gap: 5 }));
  }

  heading("Note");
  text("This report supports self-reflection and is not a clinical diagnosis. Results may be imperfect and should not replace advice from a qualified speech-language professional.", { size: 9.5, color: [95, 107, 128] });

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p).setFont("helvetica", "normal").setFontSize(8.5).setTextColor(140, 148, 165);
    doc.text(`Fluencify · generated ${when}`, M, H - 24);
    doc.text(`Page ${p} of ${pages}`, W - M, H - 24, { align: "right" });
  }
  const slug = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  doc.save(`fluency-report-${slug}.pdf`);
}
