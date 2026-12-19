// Offline integration test. Run node prepare.mjs first, then
// node tests/english-inference.mjs lesson.srt reference.wav output-directory
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import {
  parseSrt,
  speechText,
  reference,
  plan,
  issue,
  mix,
  wav,
  R,
} from "../core.js";
import { generate, dispose } from "../voice.js";

const [, , file, sample, out] = process.argv;
const source = await readFile(file);
const rows = parseSrt(source.toString("utf8"));
const original = structuredClone(rows);
const pcm = execFileSync(
  "ffmpeg",
  [
    "-loglevel",
    "error",
    "-i",
    sample,
    "-ac",
    "1",
    "-ar",
    String(R),
    "-t",
    "300",
    "-f",
    "f32le",
    "-",
  ],
  { maxBuffer: 301 * R * 4 },
);
const ref = reference(
  new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4),
);
const requests = [];
let requestIndex = -1;
// Run the actual worker module in-process. Only adapt browser message
// transport and asset reads. No network, synthetic responses or mock TTS.
globalThis.window = globalThis.self = globalThis;
const assets = new URL("../public/", import.meta.url);
globalThis.location = { origin: assets.href.slice(0, -1) };
globalThis.fetch = async (path) => {
  assert.match(path, /^\/models\/[\da-f]+-\d+\.bin$/);
  return new Response(await readFile(new URL(path.slice(1), assets)));
};
globalThis.Worker = class {
  constructor(url) {
    globalThis.postMessage = (data) => this.onmessage({ data });
    this.ready = import(url);
  }
  async postMessage(data) {
    await this.ready;
    if (data.type === "generate") {
      (requests[requestIndex] ??= []).push(data.payload.text);
      console.log(requests.length, data.payload.text);
    }
    await self.onmessage({ data });
  }
  terminate() {}
};
const signal = new AbortController().signal;
console.log("Reference", ref.start, ref.pcm.length / R);
const clips = await generate(
  ref,
  rows,
  1,
  (status) => {
    if (status.startsWith("Generating narration")) requestIndex++;
    if (status.startsWith("Retrying")) console.log(status);
  },
  signal,
  "en",
);
dispose();
assert.equal(requests.length, rows.length);
assert.deepEqual(rows, original);
const duration = rows.at(-1).fixed[1];
const timeline = plan(clips, duration, 0.28);
const report = timeline.map(({ text, start, end, pcm }, i) => {
  assert.equal(text, original[i].text);
  assert.deepEqual([start, end], original[i].fixed);
  const expected = speechText(original[i], "en");
  const unique = requests[i].filter((s, j, a) => !j || s !== a[j - 1]);
  assert.ok(requests[i].includes(expected) || unique.join(" ") === expected);
  requests[i] = expected;
  assert.doesNotMatch(requests[i], /\d,\d/);
  return {
    cue: i + 1,
    start,
    end,
    text,
    spoken: requests[i],
    seconds: pcm.length / R,
    speed: Math.max(1, pcm.length / R / (end - start)),
  };
});
await writeFile(join(out, "timings.json"), JSON.stringify(report, null, 2));
assert.deepEqual(await readFile(file), source);
console.log(
  "Above 1.18x",
  report.filter((r) => r.speed > 1.18).map((r) => [r.cue, r.speed]),
);
assert.equal(issue(timeline, duration), "");
const fits = [];
const track = await mix(timeline, duration, signal, fits);
let cursor = 0;
for (const [i, { start }] of timeline.entries()) {
  assert.ok(
    track.subarray(cursor, Math.round(start * R)).every((x) => x === 0),
  );
  cursor = fits[i].endSample;
  assert.ok(
    track
      .subarray(Math.round(start * R), cursor)
      .some((x) => Math.abs(x) > 0.01),
  );
}
await writeFile(
  join(out, "lesson.wav"),
  new Uint8Array(await wav(track).arrayBuffer()),
);
console.log("Timed WAV verified", track.length / R);
