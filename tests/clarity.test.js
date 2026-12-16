import { test } from "node:test";
import assert from "node:assert/strict";
import {
  reference,
  parse,
  parseSrt,
  speechText,
  R,
  fitSpeech,
  stretch,
  mix,
  needsRetake,
} from "../core.js";

test("retry abrupt endings and suspiciously short takes before fading", () => {
  const pcm = new Float32Array(2 * R).fill(0.05);
  const text = "Open Geo Jeebra.";
  assert.equal(needsRetake(pcm, text), true);
  pcm.fill(0, 1.6 * R);
  assert.equal(needsRetake(pcm, text), false);
  pcm.fill(0, 0.4 * R);
  assert.equal(needsRetake(pcm, text), true);
  assert.equal(needsRetake(pcm, "Nine."), false);
  assert.equal(needsRetake(new Float32Array(R), text), true);
});

test("GeoGebra is articulated in both English paths without editing captions", () => {
  const srt =
    "9\n00:00:55,917 --> 00:01:01,367\nNow open GeoGebra. Make a slider n for the number of digits.";
  const [row] = parseSrt(srt);
  assert.equal(
    speechText(row, "en"),
    "Now open Geo Jeebra. Make a slider n for the number of digits.",
  );
  assert.equal(row.text, srt.split("\n")[2]);
  assert.deepEqual(row.fixed, [55.917, 61.367]);
  for (const name of ["GeoGebra", "geogbra", "Geo Gebra", "Geo-Gebra"])
    assert.equal(
      speechText(parse("Open " + name + ".")[0], "en"),
      "Open Geo Jeebra.",
    );
  assert.equal(speechText(row, "ta"), row.text);
});

test("automatic sample keeps natural pauses on both sides", () => {
  const input = new Float32Array(R * 18);
  input.fill(0.3, R, 10 * R);
  input.fill(0.3, 10.3 * R);
  const ref = reference(input);
  assert.ok(ref.start <= 1 && ref.start > 0.8);
  assert.ok(ref.pcm.length <= 10 * R);
  assert.ok(ref.start + ref.pcm.length / R >= 10.1);
  assert.equal(ref.pcm.at(-1), 0);
});

test("manual voice selection isolates the chosen passage and rejects silence", () => {
  const a = new Float32Array(30 * R);
  a.fill(0.999, 0, 10 * R);
  a.fill(-0.3, 12 * R, 21 * R);
  const ref = reference(a);
  assert.ok(ref.start > 11);
  assert.equal(ref.quality, "Good signal");
  const manual = reference(a, 13);
  assert.equal(manual.start, 13);
  assert.ok(manual.pcm[0] < 0);
  assert.throws(() => reference(a, 24), /silent/);
  assert.equal(a[13 * R], Math.fround(-0.3));
});

test("shorten long quiet pauses before speeding up English speech", async () => {
  const pcm = new Float32Array(3 * R);
  pcm.fill(0.25, 0, R);
  pcm.fill(-0.5, 2 * R);
  const target = R * 2.5;
  const trimmed = fitSpeech(pcm, target);
  assert.equal(trimmed.length, target);
  assert.deepEqual(trimmed.slice(0, R), pcm.slice(0, R));
  assert.deepEqual(trimmed.slice(-R), pcm.slice(-R));
  assert.ok(trimmed.subarray(R, -R).every((x) => x === 0));
  const row = { srt: true, language: "en", start: 0.125, end: 2.625, pcm };
  const track = await mix([row], 3, new AbortController().signal);
  assert.deepEqual(track.slice(R * row.start, R * row.end), trimmed);
  assert.equal(track[R * row.end], 0);
});

test("the last speech samples survive slower and faster fitting", () => {
  const input = new Float32Array(R).fill(0.1);
  input[input.length - 1] = 0.75;
  for (const n of [12123, 20000, 26011, 30000]) {
    const out = stretch(input, n);
    assert.equal(out.length, n);
    assert.equal(out.at(-1), 0.75);
    assert.ok(out.every(Number.isFinite));
  }
});
