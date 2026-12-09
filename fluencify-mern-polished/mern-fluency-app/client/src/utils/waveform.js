export const WAVE_BARS = 160;

// Amplitude envelope (WAVE_BARS values, 0-1) of an audio file/blob, or null if the browser can't decode it.
// Only this envelope is ever saved; it cannot be turned back into speech.
export async function computePeaks(file, bars = WAVE_BARS) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    const buf = await ctx.decodeAudioData(await file.arrayBuffer());
    ctx.close?.();
    const data = buf.getChannelData(0);
    const step = Math.max(1, Math.floor(data.length / bars));
    const out = [];
    for (let i = 0; i < bars; i++) {
      let max = 0;
      for (let j = i * step; j < Math.min(data.length, (i + 1) * step); j++) max = Math.max(max, Math.abs(data[j]));
      out.push(max);
    }
    const top = Math.max(...out, 0.001);
    return { peaks: out.map((v) => Math.round((v / top) * 1000) / 1000), duration: buf.duration };
  } catch {
    return null;
  }
}
