import { R, join, needsRetake, speechBounds } from "./core.js";

// Split expanded speech only. Never cut numbers at commas or decimal points.
export function phrases(text) {
  return text.split(/(?<=[.!?:;])\s+(?=\S)/u);
}

export async function englishTake(
  text,
  index,
  report,
  signal,
  synth,
  seconds = Infinity,
) {
  const parts = phrases(text);
  async function render(part) {
    signal.throwIfAborted();
    try {
      const pcm = await synth(part);
      signal.throwIfAborted();
      if (pcm?.length && pcm.every(Number.isFinite) && !needsRetake(pcm, part))
        return pcm;
    } catch (err) {
      signal.throwIfAborted();
      if (!/speech stopped early/i.test(err.message)) throw err;
    }
  }
  const dense = text.split(/\s+/).length > seconds * 3;
  if (parts.length === 1 || !dense) {
    const whole = await render(text);
    if (whole) return whole;
    report("Retrying incomplete speech · " + (index + 1));
  }
  const clips = [];
  for (const [i, part] of parts.entries()) {
    let pcm = await render(part);
    if (!pcm && parts.length > 1) {
      report("Retrying phrase " + (i + 1) + " · segment " + (index + 1));
      pcm = await render(part);
    }
    if (!pcm) {
      const error = Error(
        "Speech may be incomplete in segment " +
          (index + 1) +
          ", phrase " +
          (i + 1) +
          ". Try a different voice sample or shorten this phrase.",
      );
      error.retried = true;
      throw error;
    }
    if (parts.length === 1) return pcm;
    const [a, b] = speechBounds(pcm);
    clips.push(pcm.subarray(Math.max(0, a - 960), b + 1920));
  }
  return join(clips, Math.round(R * 0.045));
}
