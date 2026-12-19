import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSrt, speechText, R, issue, mix, plan, wav } from "../core.js";

const file =
  "\uFEFF1\r\n00:00:00,125 --> 00:00:02,500\r\n<i>Welcome</i>\r\nto class.\r\n  \r\n2\r\n00:00:03.375 --> 00:00:04.125\r\n2 &lt; 3";
const clips = () =>
  parseSrt(file).map((row, i) => ({
    ...row,
    pcm: new Float32Array(R).fill(i ? 0.25 : 0.5),
  }));
test("SRT keeps multiline captions together, without speaking indexes or tags", () => {
  const rows = parseSrt(file);
  assert.deepEqual(
    rows.map((r) => r.text),
    ["Welcome to class.", "2 < 3"],
  );
  assert.equal(speechText(rows[1], "en"), "two less than three");
  assert.deepEqual(
    rows.map((r) => r.fixed),
    [
      [0.125, 2.5],
      [3.375, 4.125],
    ],
  );
  assert.deepEqual(
    parseSrt("01:01:00,050 --> 01:01:01,100\nHello.")[0].fixed,
    [3660.05, 3661.1],
  );
});
test("same precise onsets, silence and fit in WAV and longer video", async () => {
  const rows = plan(clips(), 7, 0.48);
  assert.equal(issue(rows, 7), "");
  const samples = await mix(rows, 4.125, new AbortController().signal);
  const video = await mix(rows, 7, new AbortController().signal);
  assert.deepEqual(video.slice(0, samples.length), samples);
  assert.equal(wav(samples).size, 44 + R * 4.125 * 2);
  assert.ok(samples.subarray(0, R * 0.125).every((x) => x === 0));
  assert.equal(samples[R * 0.125], 0.5);
  assert.ok(samples.subarray(R * 1.125, R * 3.375).every((x) => x === 0));
  assert.equal(samples[R * 3.375], 0.25);
  assert.equal(samples.at(-1), 0.25);
  assert.ok(video.subarray(samples.length).every((x) => x === 0));
  assert.match(issue(rows, 4), /outside/);
});
test("misformatted or overlapping blocks cannot silently disappear", () => {
  for (const text of [
    "",
    "1",
    "00:00:01,000 --> 00:00:02,000\n",
    "00:00:10,000 --> 00:00:05,000\nReversed.",
    "00:60:00,000 --> 00:65:00,000\nBad minutes.",
    file + "\n\n3\n00:00:04,000 --> 00:00:06,000\nOverlap",
    file + "\n3\n00:00:05,000 --> 00:00:06,000\nMissing separator",
    file + "\n\n3\nInvalid\nBad block",
    "99:00:00,000 --> 99:05:00,000\nHuge",
  ])
    assert.throws(() => parseSrt(text));
});
test("very tight captions warn without blocking export", async () => {
  const rows = plan(clips(), 7, 0.48);
  rows[1].end = 3.6;
  assert.equal(issue(rows, 3.6), "");
  const fits = [];
  const audio = await mix(rows, 3.6, new AbortController().signal, fits);
  assert.ok(fits[1].speed > 2);
  assert.equal(audio.at(-1), 0.25);
  assert.equal(plan(rows, 7, 0.48)[1].end, 4.125);
});
test("caption 15 fits 12s into 5.5s with no overlap or change to the five-minute video", async () => {
  const rows = Array.from({ length: 60 }, (_, i) => ({
    start: i * 5,
    end: i * 5 + 4,
    srt: true,
    text: "Cue " + (i + 1),
    pcm: new Float32Array(R).fill(0.25),
  }));
  Object.assign(rows[14], {
    start: 69,
    end: 74.5,
    pcm: new Float32Array(12 * R).fill(0.125),
  });
  rows[14].pcm.fill(0.75, -R / 4);
  rows[15].start = 74.5;
  const fits = [];
  const out = await mix(rows, 300, new AbortController().signal, fits);
  assert.equal(out.length, 300 * R);
  assert.equal(fits[14].speed, 12 / 5.5);
  assert.equal(fits[14].borrowed, 0);
  assert.equal(out[69 * R], 0.125);
  assert.equal(out[74.5 * R - 1], 0.75);
  assert.equal(out[74.5 * R], 0.25);
  assert.equal(rows[14].end, 74.5);
  assert.equal(rows[14].text, "Cue 15");
});
test("pause removal precedes gap use and speech stays clear of the next cue", async () => {
  const pcm = new Float32Array(12 * R).fill(0.25);
  pcm.fill(0, 4 * R, 6 * R);
  const rows = [
    { start: 0, end: 5.5, srt: true, pcm },
    { start: 6.5, end: 7.5, srt: true, pcm: pcm.slice(0, R) },
  ];
  const fits = [];
  const out = await mix(rows, 7.5, new AbortController().signal, fits);
  assert.equal(fits[0].borrowed, 0.92);
  assert.ok(Math.abs(fits[0].speed - 10.14 / 6.42) < 1e-6);
  assert.ok(out.subarray(fits[0].endSample, 6.5 * R).every((x) => !x));
  assert.equal(out[6.5 * R], 0.25);
});
