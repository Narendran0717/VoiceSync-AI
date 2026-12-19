import { test } from "node:test";
import assert from "node:assert/strict";
import { englishTake } from "../english-take.js";
import { R, parseSrt, speechText, plan, mix } from "../core.js";

const good = new Float32Array(3 * R).fill(0.07, 0, 2.8 * R);
const signal = new AbortController().signal;
const quiet = () => {};
test("segment 28 keeps its text and 5.5 seconds, retrying only the incomplete phrase", async () => {
  const text =
    "Drag to k = 6. The digit is 7 in the ten lakhs place: 7 × 10,00,000 = 70,00,000.";
  const [row] = parseSrt("28\n00:02:12,500 --> 00:02:18,000\n" + text, "en");
  const calls = [];
  const pcm = await englishTake(
    speechText(row, "en"),
    27,
    quiet,
    signal,
    async (part) => {
      calls.push(part);
      return calls.length === 2 ? good.subarray(0, R) : good;
    },
    5.5,
  );
  const place = "The digit is seven in the ten lakhs place:";
  assert.deepEqual(calls, [
    "Drag to kay equals six.",
    place,
    place,
    "seven times ten lakh equals seventy lakh.",
  ]);
  assert.equal(row.text, text);
  assert.deepEqual(row.fixed, [132.5, 138]);
  const out = await mix(
    plan([{ ...row, pcm, language: "en" }], 138, 0),
    138,
    signal,
  );
  assert.ok(out.subarray(0, 132.5 * R).every((x) => !x));
  assert.ok(out.subarray(137.5 * R, 138 * R).some((x) => x));
  assert.equal(out.length, 138 * R);
});
test("a stopped take falls back to sentences and preserves decimals", async () => {
  const calls = [];
  await englishTake(
    "Use 1.5. Now multiply.",
    0,
    quiet,
    signal,
    async (part) => {
      calls.push(part);
      if (calls.length === 1) throw Error("Speech stopped early.");
      return good;
    },
  );
  assert.deepEqual(calls, [
    "Use 1.5. Now multiply.",
    "Use 1.5.",
    "Now multiply.",
  ]);
});
test("persistent failure stays visible and retries are bounded", async () => {
  let count = 0;
  await assert.rejects(
    englishTake("One.", 27, quiet, signal, async () => {
      count++;
      return null;
    }),
    /segment 28, phrase 1/,
  );
  assert.equal(count, 2);
});
