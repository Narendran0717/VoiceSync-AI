import { PocketTTS } from "./engine/index.js";
import {
  R,
  join,
  stretch,
  reference,
  speechText,
  speechBounds,
} from "./core.js";
import { englishTake } from "./english-take.js";
import { runCaptions } from "./captions-recovery.js";
let engine, voice, voiceSample;
let tamilWorker;
async function tamilSpeech(text, status, report, signal) {
  tamilWorker ??= new Worker(new URL("./tamil-worker.js", import.meta.url), {
    type: "module",
  });
  const worker = tamilWorker;
  const { clips, rate } = await new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    const finish = (err, data) => {
      signal.removeEventListener("abort", abort);
      worker.onmessage = worker.onerror = null;
      if (err) {
        // A pronunciation error doesn't invalidate a loaded Tamil model.
        if (!data || data.loadFailed) {
          worker.terminate();
          tamilWorker = null;
        }
        const error = Error("Tamil narration failed. " + err);
        error.engineUnavailable = data?.loadFailed;
        reject(error);
      } else resolve(data);
    };
    worker.onerror = (e) =>
      finish(e.message || "Could not start the Tamil voice.");
    worker.onmessage = ({ data }) => {
      if (data.progress) report(data.progress);
      else finish(data.error, data);
    };
    worker.postMessage({ text, status });
  });
  signal.throwIfAborted();
  const pcm = join(clips, Math.round(rate * 0.1));
  if (!pcm.length || rate === R) return pcm;
  // Render at the same sample rate used by WAV, timeline and MP4 exports.
  const ctx = new OfflineAudioContext(
    1,
    Math.round((pcm.length * R) / rate),
    R,
  );
  const src = ctx.createBufferSource();
  src.buffer = ctx.createBuffer(1, pcm.length, rate);
  src.buffer.copyToChannel(pcm, 0);
  src.connect(ctx.destination);
  src.start();
  return (await ctx.startRendering()).getChannelData(0);
}
export function dispose() {
  tamilWorker?.terminate();
  tamilWorker = null;
  if (engine) {
    for (const p of engine._pending.values()) p.reject(new Error("Cancelled"));
    engine.destroy();
  }
  engine = voice = voiceSample = null;
}
export async function decode(file) {
  const ctx = new OfflineAudioContext(1, 1, R);
  const audio = await ctx.decodeAudioData(await file.arrayBuffer());
  const a = new Float32Array(audio.length);
  for (let c = 0; c < audio.numberOfChannels; c++) {
    const ch = audio.getChannelData(c);
    for (let j = 0; j < a.length; j++) a[j] += ch[j] / audio.numberOfChannels;
  }
  return { file, duration: audio.duration, recording: a, ...reference(a) };
}
async function synth(text) {
  const pieces = [];
  const metrics = await engine.generate(text, {
    voice,
    onChunk: (x) => pieces.push(x),
  });
  if (!metrics.stopped) return pieces.length === 1 ? pieces[0] : join(pieces);
}
export async function generate(
  ref,
  rows,
  speed,
  report,
  signal,
  language = "en",
  options,
) {
  const tamil = language === "ta";
  if (!window.WebAssembly || !crypto.subtle || !window.Worker)
    throw Error(
      "Use current Chrome or Edge over HTTPS for on-device inference.",
    );
  if (!tamil && !engine) {
    report("Loading voice engine");
    engine = new PocketTTS({
      ortBaseUrl: location.origin + "/engine/",
      modelBaseUrl: location.origin + "/models",
      maxThreads:
        self.crossOriginIsolated && navigator.hardwareConcurrency >= 4 ? 2 : 1,
      cacheName: "voicesync-english-v1",
    });
    try {
      await engine.load((p) => {
        if (p.loaded)
          report(
            (p.fromCache ? "Reading cache" : "Downloading") +
              " · " +
              p.label.replaceAll("_", " ") +
              " · " +
              Math.floor((p.loaded / p.total) * 100) +
              "%",
          );
      });
    } catch (e) {
      dispose();
      throw Error(
        "Voice model unavailable. Check storage and retry. " + e.message,
      );
    }
  }
  if (!tamil && (!voice || voiceSample !== ref.pcm)) {
    report("Model ready · Analyzing reference voice");
    voice = await engine.cloneVoice(ref.pcm);
    voiceSample = ref.pcm;
  }
  async function render(r, i, attempt = 0) {
    signal.throwIfAborted();
    const status =
      (attempt
        ? "Retrying narration"
        : tamil
          ? "Generating Tamil narration"
          : "Generating narration") +
      " · " +
      (i + 1) +
      " / " +
      rows.length;
    report(status);
    const chunks = [];
    if (tamil) {
      chunks.push(await tamilSpeech(r.text, status, report, signal));
      signal.throwIfAborted();
    } else {
      const text = speechText(r, language);
      const parts = r.srt ? [text] : text.match(/.{1,155}(?:\s|$)|\S+/gu) || [];
      for (const part of parts) {
        chunks.push(
          await englishTake(
            part.trim(),
            i,
            report,
            signal,
            synth,
            r.srt ? r.fixed[1] - r.fixed[0] : Infinity,
          ),
        );
      }
    }
    const raw = chunks.length === 1 ? chunks[0] : join(chunks);
    if (
      !raw.length ||
      !raw.every(Number.isFinite) ||
      !raw.some((x) => Math.abs(x) > 0.01)
    )
      throw Error(
        "No usable speech in segment " +
          (i + 1) +
          ". Check pronunciation and retry.",
      );
    const [a, b] = speechBounds(raw);
    // Keep quiet consonants and releases around the active speech.
    const clip = raw.subarray(Math.max(0, a - 960), b + (tamil ? 1920 : 3840));
    const pcm = stretch(clip, Math.round(clip.length / speed));
    for (let k = 0; k < Math.min(120, pcm.length); k++) {
      pcm[k] *= k / 120;
      pcm[pcm.length - 1 - k] *= k / 120;
    }
    return { ...r, pcm, language };
  }
  if (rows[0]?.srt) return runCaptions(rows, render, signal, report, options);
  const results = [];
  for (const [i, r] of rows.entries()) results.push(await render(r, i));
  return results;
}
