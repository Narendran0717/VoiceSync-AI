import { embedded } from "./captions.js";
import {
  Input,
  BlobSource,
  ALL_FORMATS,
  CanvasSink,
  AudioSampleSink,
  EncodedPacketSink,
  EncodedVideoPacketSource,
  CanvasSource,
  AudioBufferSource,
  EncodedAudioPacketSource,
  NullTarget,
  Output,
  Mp4OutputFormat,
  StreamTarget,
  canEncodeVideo,
  canEncodeAudio,
} from "mediabunny";
import { registerAacEncoder } from "@mediabunny/aac-encoder";
import { clock, R } from "./core.js";
const open = (file) =>
  new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
export async function inspect(file) {
  const input = open(file);
  try {
    const v = await input.getPrimaryVideoTrack(),
      a = await input.getPrimaryAudioTrack();
    if (!v) throw Error("No video found. Use H.264 MP4.");
    const offset = await v.getFirstTimestamp(),
      duration = (await v.computeDuration()) - offset,
      w = await v.getDisplayWidth(),
      h = await v.getDisplayHeight(),
      stats = await v.computePacketStats(),
      codec = await v.getCodec();
    if (!(duration > 0 && w && h))
      throw Error("Invalid duration or dimensions.");
    const info = {
      file,
      duration,
      offset,
      w,
      h,
      codec,
      videoBytes: Math.min(file.size, (stats.averageBitrate * duration) / 8),
      fps: stats.averagePacketRate,
      audio: a ? (await a.getCodec()) || "Unknown" : "Silent",
      options: {},
    };
    for (const [name, scale, rate] of [
      ["Original", 1, 0],
      ["Balanced", 1, 3800000],
      ["Compressed", Math.min(1, 720 / h), 1350000],
    ]) {
      const width = scale === 1 ? w : 2 * Math.round((w * scale) / 2),
        height = scale === 1 ? h : 2 * Math.round((h * scale) / 2);
      const enabled = rate
        ? (await v.canDecode()) &&
          (await canEncodeVideo("avc", { width, height, bitrate: rate }))
        : new Mp4OutputFormat().getSupportedVideoCodecs().includes(codec);
      info.options[name] = { width, height, rate, enabled };
    }
    return info;
  } finally {
    input.dispose();
  }
}
// A second alignment of the same source can reuse completed evidence.
// Weak keys release results on video replacement or reset.
const analysisCache = new WeakMap();
export async function analyze(info, cues, ocr, report, signal) {
  signal.throwIfAborted();
  const cached = analysisCache.get(info.file);
  if (cached && cached.cues === cues && cached.ocr === ocr)
    return cached.result;
  const input = open(info.file),
    evidence = [...cues],
    warnings = [];
  let worker;
  try {
    const video = await input.getPrimaryVideoTrack(),
      audio = await input.getPrimaryAudioTrack();
    const cuts = [0];
    try {
      if (!cues.length) evidence.push(...(await embedded(info.file, signal)));
    } catch {
      signal.throwIfAborted();
      warnings.push("Use a sidecar SRT for subtitles");
    }
    try {
      const sink = new CanvasSink(video, {
        width: 96,
        height: 54,
        fit: "contain",
        poolSize: 1,
      });
      let prev,
        i = 0;
      for await (const frame of sink.canvasesAtTimestamps(
        Array.from(
          { length: Math.ceil(info.duration * 2) },
          (_, j) => info.offset + j / 2,
        ),
      )) {
        signal.throwIfAborted();
        const t = i++ / 2;
        if (!frame) continue;
        if (i % 4 === 1)
          report(
            "Scanning slides · " + clock(t) + " / " + clock(info.duration),
          );
        const data = frame.canvas
          .getContext("2d")
          .getImageData(0, 0, 96, 54).data;
        if (prev) {
          let sum = 0;
          for (let p = 0; p < data.length; p += 4)
            sum += Math.abs(data[p + 1] - prev[p + 1]);
          if (sum / (96 * 54) > 4 && t - cuts.at(-1) >= 1) {
            cuts.push(t);
            evidence.push({ t, kind: "Scene" });
          }
        }
        prev = data;
      }
    } catch {
      signal.throwIfAborted();
      warnings.push("Frame scan incomplete");
    }
    if (audio)
      try {
        report("Detecting pauses in source audio");
        let last = -1;
        for await (const sample of new AudioSampleSink(audio).samples()) {
          try {
            signal.throwIfAborted();
            const a = new Float32Array(sample.numberOfFrames);
            sample.copyTo(a, { planeIndex: 0, format: "f32-planar" });
            let sum = 0;
            for (let i = 0; i < a.length; i += 8) sum += a[i] ** 2;
            if ((sum * 8) / a.length > 0.00032) {
              const t = sample.timestamp - info.offset;
              if (t - last > 0.38 && t >= 0)
                evidence.push({ t, kind: "Activity" });
              last = t;
            }
          } finally {
            sample.close();
          }
        }
      } catch {
        signal.throwIfAborted();
        warnings.push("Audio analysis unavailable");
      }
    if (ocr)
      try {
        report("Loading English slide reader");
        const { createWorker } = await import("tesseract.js");
        const base = location.origin + "/engine/";
        worker = await createWorker("eng", 1, {
          workerPath: base + "worker.min.js",
          corePath: base + "tesseract-core-simd-lstm.wasm.js",
          langPath: base.slice(0, -1),
          workerBlobURL: false,
          cacheMethod: "none",
          errorHandler: () => {},
        });
        signal.addEventListener("abort", () => worker?.terminate(), {
          once: true,
        });
        const reader = new CanvasSink(video, { width: 960, poolSize: 1 });
        for (const [i, t] of cuts.entries()) {
          signal.throwIfAborted();
          report("Reading slide " + (i + 1) + " / " + cuts.length);
          const frame = await reader.getCanvas(
            info.offset + Math.min(t + 0.3, info.duration - 0.01),
          );
          if (!frame) continue;
          const img = frame.canvas.convertToBlob
            ? await frame.canvas.convertToBlob()
            : frame.canvas;
          const { data } = await worker.recognize(img);
          if (data.text.trim())
            evidence.push({ t, text: data.text, kind: "Slide text" });
        }
      } catch {
        signal.throwIfAborted();
        warnings.push("Slide reading unavailable");
      }
    const result = {
      evidence,
      note:
        cuts.length -
        1 +
        " visual changes · " +
        evidence.filter((e) => e.text).length +
        " text cues · " +
        evidence.filter((e) => e.kind === "Activity").length +
        " audio starts. " +
        warnings.join(". "),
    };
    if (!warnings.length && !signal.aborted)
      analysisCache.set(info.file, { cues, ocr, result });
    return result;
  } finally {
    input.dispose();
    await worker?.terminate();
  }
}
// At 24 kHz mono the software AAC encoder can hang at 96 kbps on the
// transition from silence to speech. Leave headroom for transient frames.
export const narrationBitrate = 64000;
let registered = false;
class AudioFailure extends Error {}

// A browser can advertise AAC support and then stop emitting dequeue events.
// Bound each encoder wait independently, including final flush. A long video
// never times out while blocks continue to complete.
async function audioStep(start, signal) {
  signal.throwIfAborted();
  let timer, abort;
  try {
    const stop = new Promise((_, reject) => {
      abort = () => reject(signal.reason);
      signal.addEventListener("abort", abort, { once: true });
      timer = setTimeout(
        () => reject(Error("AAC encoder stopped responding")),
        8000,
      );
    });
    return await Promise.race([start(), stop]);
  } catch (error) {
    signal.throwIfAborted();
    throw new AudioFailure(error.message || String(error), { cause: error });
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
  }
}

function useSoftwareAac() {
  if (!registered) {
    registerAacEncoder();
    registered = true;
  }
}

export async function render(info, pcm, quality, report, signal) {
  signal.throwIfAborted();
  if (
    !registered &&
    !(await audioStep(
      () =>
        canEncodeAudio("aac", {
          sampleRate: R,
          numberOfChannels: 1,
          bitrate: narrationBitrate,
        }),
      signal,
    ).catch(() => {
      signal.throwIfAborted();
      return false;
    }))
  )
    useSoftwareAac();

  const firstWasSoftware = registered;
  for (let attempt = 0; attempt < 2; attempt++) {
    signal.throwIfAborted();
    try {
      return await renderOnce(
        info,
        pcm,
        quality,
        attempt ? (message) => report("AAC retry · " + message) : report,
        signal,
        attempt && firstWasSoftware ? 48000 : narrationBitrate,
      );
    } catch (error) {
      signal.throwIfAborted();
      if (!(error instanceof AudioFailure)) throw error;
      if (attempt)
        throw Error(
          "Audio export failed twice. Your narration is still available. Save the WAV and retry the video in a new browser tab. " +
            error.message,
        );
      report("Restarting audio export with the bundled AAC encoder");
      useSoftwareAac();
    }
  }
}

async function renderOnce(info, pcm, quality, report, signal, bitrate) {
  const { rate, width, height, enabled } = info.options[quality];
  if (!enabled) throw Error("Encoding unavailable. Choose another quality.");
  const input = open(info.file);
  // Keep immutable browser-managed chunks. Patch MP4 header ranges without a whole-file JS buffer.
  let output, encoder;
  try {
    const v = await input.getPrimaryVideoTrack();
    let blob = new Blob([], { type: "video/mp4" });
    const target = new StreamTarget(
      new WritableStream({
        write({ position, data }) {
          const pieces = [blob.slice(0, position)];
          if (position > blob.size)
            pieces.push(new Uint8Array(position - blob.size));
          pieces.push(data);
          if (position + data.length < blob.size)
            pieces.push(blob.slice(position + data.length));
          blob = new Blob(pieces, { type: "video/mp4" });
        },
      }),
      { chunked: true, chunkSize: 4 * 1024 * 1024 },
    );
    output = new Output({
      format: new Mp4OutputFormat({ fastStart: false }),
      target,
    });
    const canvas = rate ? new OffscreenCanvas(width, height) : null;
    const vs = rate
      ? new CanvasSource(canvas, { codec: "avc", bitrate: rate })
      : new EncodedVideoPacketSource(info.codec);
    // Encode separately to express the final partial AAC frame's presentation duration.
    const audioTrack = new EncodedAudioPacketSource("aac"),
      pending = [];
    encoder = new Output({
      format: new Mp4OutputFormat({ fastStart: false }),
      target: new NullTarget(),
    });
    const as = new AudioBufferSource({
      codec: "aac",
      bitrate,
      onEncodedPacket: (packet, meta) => pending.push({ packet, meta }),
    });
    encoder.addAudioTrack(as);
    await audioStep(() => encoder.start(), signal);
    async function drain() {
      for (const { packet, meta } of pending.splice(0)) {
        const left = info.duration - packet.timestamp;
        if (left > 0)
          await audioTrack.add(
            left < packet.duration ? packet.clone({ duration: left }) : packet,
            meta,
          );
      }
    }
    output.addVideoTrack(vs, { rotation: rate ? 0 : await v.getRotation() });
    output.addAudioTrack(audioTrack);
    await output.start();
    let cursor = 0,
      sec = -1;
    async function feed(t) {
      signal.throwIfAborted();
      while (cursor < pcm.length && cursor / R < t) {
        signal.throwIfAborted();
        const data = pcm.subarray(
          cursor,
          cursor + (registered ? 2 * R : R / 4),
        );
        const buf = new AudioBuffer({
          length: data.length,
          numberOfChannels: 1,
          sampleRate: R,
        });
        buf.copyToChannel(data, 0);
        await audioStep(() => as.add(buf), signal);
        await drain();
        cursor += data.length;
      }
      if (Math.floor(t) > sec && Number.isFinite(t)) {
        sec = Math.floor(t);
        report(
          (rate ? "Encoding" : "Copying video and encoding audio") +
            " · " +
            clock(t) +
            " / " +
            clock(info.duration),
        );
      }
    }
    if (!rate) {
      const decoderConfig = await v.getDecoderConfig();
      let first = true;
      for await (const p of new EncodedPacketSink(v).packets()) {
        const t = p.timestamp - info.offset;
        signal.throwIfAborted();
        if (t + 0.001 > cursor / R || Math.floor(t) > sec)
          await feed(t + 0.001);
        await vs.add(
          info.offset ? p.clone({ timestamp: t }) : p,
          first ? { decoderConfig } : undefined,
        );
        first = false;
      }
    } else {
      const sink = new CanvasSink(v, {
        width,
        height,
        fit: "contain",
        poolSize: 1,
      });
      const context = canvas.getContext("2d");
      for await (const frame of sink.canvases()) {
        const t = frame.timestamp - info.offset;
        signal.throwIfAborted();
        if (t + 0.001 > cursor / R || Math.floor(t) > sec)
          await feed(t + 0.001);
        context.drawImage(frame.canvas, 0, 0);
        await vs.add(t, frame.duration);
      }
    }
    vs.close();
    await feed(Infinity);
    report("Finishing AAC audio");
    await audioStep(() => {
      as.close();
      return encoder.finalize();
    }, signal);
    await drain();
    audioTrack.close();
    report("Writing MP4");
    await output.finalize();
    signal.throwIfAborted();
    report("Verifying final MP4");
    const remove = () => {
      blob = null;
    };
    const check = open(blob);
    try {
      const track = await check.getPrimaryVideoTrack(),
        aud = await check.getAudioTracks();
      const duration = await track.computeDuration();
      if (
        aud.length !== 1 ||
        (await aud[0].getCodec()) !== "aac" ||
        Math.abs(duration - info.duration) > 0.05 ||
        Math.abs((await aud[0].computeDuration()) - duration) > 0.13 ||
        (await track.getDisplayWidth()) !== width ||
        (await track.getDisplayHeight()) !== height
      )
        throw Error(
          "Output track checks failed. Try Original with an H.264 MP4.",
        );
      signal.throwIfAborted();
      return { blob, duration, width, height, quality, remove };
    } finally {
      check.dispose();
    }
  } catch (e) {
    // A wedged encoder can also block its cleanup. Keep the next attempt
    // independent of it, with a fresh muxer and fresh packet queue.
    for (const resource of [encoder, output]) {
      if (resource?.state === "started") void resource.cancel().catch(() => {});
    }
    throw e;
  } finally {
    input.dispose();
  }
}
