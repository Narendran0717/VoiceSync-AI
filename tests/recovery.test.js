import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canExport,
  editCaption,
  failedIndexes,
  exportWarning,
  runCaptions,
} from "../captions-recovery.js";
import { parseSrt, plan, mix, R } from "../core.js";
import { englishTake } from "../english-take.js";

const source =
  "5\n00:00:00,100 --> 00:00:01,000\nWelcome\n\n8\n00:00:01,250 --> 00:00:02,000\n<i>Two</i>\nlines\n\n15\n00:00:02,500 --> 00:00:03,500\nEnd";
const input = parseSrt(source);
const signal = new AbortController().signal;
const quiet = () => {};
const clip = (r, i) => ({
  ...r,
  pcm: new Float32Array(R / 2).fill((i + 1) / 4),
});
const fail = () => {
  throw Error("Pronunciation failed");
};

test("retry once, skip, then recover just one edited row without moving adjacent speech", async () => {
  const calls = [],
    counts = [];
  const results = await runCaptions(
    input,
    (r, i) => {
      calls.push(i);
      return i === 1 ? fail() : clip(r, i);
    },
    signal,
    quiet,
    { progress: (p) => counts.push(p) },
  );
  assert.deepEqual(calls, [0, 1, 1, 2]);
  assert.deepEqual(
    counts.map((p) => [p.generated, p.failed, p.remaining]),
    [
      [0, 0, 3],
      [1, 0, 2],
      [1, 1, 1],
      [2, 1, 0],
    ],
  );
  const previous = plan(results, 4, 0.48);
  previous[1].start = 1.35;
  assert.equal(previous[1].failure, "Pronunciation failed");
  assert.equal(exportWarning(previous), "1 silent caption");
  assert.equal(canExport(previous, null), false);
  assert.equal(canExport(previous, previous), true);
  assert.equal(canExport(previous.slice(), previous), false);
  const details = [];
  const track = await mix(previous, 4, signal, details);
  assert.ok(details.every((f) => Number.isFinite(f.speed)));
  assert.ok(track.subarray(R, 2.5 * R).every((x) => !x));
  assert.equal(track[2.5 * R], 0.75);
  const edit = editCaption(source, 1, "Second\nline", "en");
  assert.equal(
    edit.source,
    source.replace("<i>Two</i>\nlines", "Second\nline"),
  );
  const revised = await runCaptions(
    edit.parsed,
    (r, i) => {
      assert.equal(i, 1);
      assert.equal(r.text, "Second line");
      return clip(r, i);
    },
    signal,
    quiet,
    { previous, indexes: [1] },
  );
  assert.equal(revised[1].start, 1.35);
  assert.equal(revised[1].end, 2);
  assert.deepEqual(revised[1].fixed, [1.25, 2]);
  assert.equal(exportWarning(revised), "");
  assert.equal(canExport(revised, null), true);
  assert.equal(revised[0], previous[0]);
  assert.equal(revised[2], previous[2]);
  const fixed = await mix(revised, 4, signal);
  assert.equal(fixed[Math.round(1.35 * R)], 0.5);
  assert.deepEqual(track.slice(0, 1.35 * R), fixed.slice(0, 1.35 * R));
  assert.deepEqual(track.slice(2 * R), fixed.slice(2 * R));
});

test("a 77-caption bulk retry touches only missing or unsuccessful replacements", async () => {
  const rows = Array.from({ length: 77 }, (_, i) => ({
    ...input[0],
    fixed: [i, i + 1],
  }));
  const failed = [0, 22, 76];
  const previous = await runCaptions(
    rows,
    (r, i) => (failed.includes(i) ? fail() : clip(r, i)),
    signal,
    quiet,
  );
  assert.deepEqual(failedIndexes(previous), failed);
  const calls = [];
  const next = await runCaptions(
    rows,
    (r, i) => {
      calls.push(i);
      return clip(r, i);
    },
    signal,
    quiet,
    { previous, indexes: failedIndexes(previous) },
  );
  assert.deepEqual(calls, failed);
  assert.equal(next[23], previous[23]);
  assert.deepEqual(failedIndexes(next), []);
  const bad = await runCaptions(rows, fail, signal, quiet, {
    previous: next,
    indexes: [22],
  });
  assert.equal(bad[22].pcm, next[22].pcm);
  assert.deepEqual(failedIndexes(bad), [22]);
  assert.equal(exportWarning(bad), "1 previous take");
  assert.equal(canExport(bad, null), false);
  assert.equal(
    exportWarning([bad[22], previous[0]]),
    "1 silent caption and 1 previous take",
  );
});

test("Tamil editor keeps source text separate from pronunciation and disallows extra cues", () => {
  const script = source.replace("<i>Two</i>\nlines", "மதிப்பு 3 + 4");
  const row = parseSrt(script, "ta")[1];
  assert.equal(row.sourceText, "மதிப்பு 3 + 4");
  assert.notEqual(row.text, row.sourceText);
  const { source: next, parsed } = editCaption(script, 1, "மதிப்பு 5", "ta");
  assert.equal(next, script.replace("3 + 4", "5"));
  assert.match(parsed[1].text, /ஐந்து/);
  for (const edit of ["", "   ", "hello\n\nnew", "1 --> 2"])
    assert.throws(() => editCaption(script, 1, edit, "ta"));
});

test("incomplete English speech isn't retried twice at each layer", async () => {
  let calls = 0;
  const result = await runCaptions(
    input,
    async (r, i) => {
      if (i === 1)
        await englishTake("Word.", i, quiet, signal, async () => {
          calls++;
          return null;
        });
      return clip(r, i);
    },
    signal,
    quiet,
  );
  assert.equal(calls, 2);
  assert.match(result[1].failure, /segment 2, phrase 1/);
  assert.ok(result[2].pcm.length);
});

test("abort preserves completed audio and does not continue or retry", async () => {
  const c = new AbortController();
  let saved,
    calls = [];
  await assert.rejects(
    runCaptions(
      input,
      async (r, i) => {
        calls.push(i);
        if (i === 1) c.abort();
        return clip(r, i);
      },
      c.signal,
      quiet,
      { onCancel: (rows) => (saved = rows) },
    ),
    { name: "AbortError" },
  );
  assert.deepEqual(calls, [0, 1]);
  assert.deepEqual(failedIndexes(saved), [1, 2]);
  assert.ok(saved[0].pcm.length > 0);
});

test("all failed rows remain repairable, while an unavailable engine stops the batch", async () => {
  const failed = await runCaptions(input, fail, signal, quiet);
  assert.deepEqual(failedIndexes(failed), [0, 1, 2]);
  assert.equal(exportWarning(failed), "3 silent captions");
  assert.equal(canExport(failed, failed), false);
  const repaired = await runCaptions(input, clip, signal, quiet, {
    previous: failed,
    indexes: [1],
  });
  assert.deepEqual(failedIndexes(repaired), [0, 2]);
  let calls = 0;
  await assert.rejects(
    runCaptions(
      input,
      () => {
        calls++;
        throw Object.assign(Error("No model"), { engineUnavailable: true });
      },
      signal,
      quiet,
    ),
    /No model/,
  );
  assert.equal(calls, 1);
});
