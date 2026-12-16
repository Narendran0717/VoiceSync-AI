import { test } from "node:test";
import assert from "node:assert/strict";
import { languageFor, tamilSpoken } from "../tamil.js";
import { parseSrt, parse, plan, R, mix } from "../core.js";

const srt =
  "1\n00:00:00,750 --> 00:00:04,000\nவணக்கம் மாணவர்களே!\n\n2\n00:00:05,250 --> 00:00:09,500\n3 + 4 = 7.";
const sum = "மூன்று கூட்டல் நான்கு சமம் ஏழு.";
test("detect Tamil script and preserve language overrides", () => {
  assert.equal(languageFor(srt), "ta");
  assert.equal(languageFor("Today we learn 3 + 4."), "en");
  assert.equal(languageFor("3 + 4", "ta"), "ta");
  assert.equal(languageFor(srt, "en"), "en");
  assert.equal(parse("3 + 4 = 7.", "ta")[0].text, sum);
  assert.equal(parse("3 + 4 = 7.")[0].text, "three plus four equals seven.");
});
test("Tamil math and Indian digit grouping", () => {
  assert.equal(tamilSpoken("௩ + ௪ = ௭."), sum);
  assert.equal(tamilSpoken("10,00,000"), "பத்து லட்சம்");
  assert.equal(
    tamilSpoken("9,99,999"),
    "ஒன்பது லட்சத்து தொண்ணூற்று ஒன்பது ஆயிரத்து தொள்ளாயிரத்து தொண்ணூற்று ஒன்பது",
  );
  assert.equal(tamilSpoken("5.07"), "ஐந்து புள்ளி பூஜ்ஜியம் ஏழு");
});
test("Tamil SRT keeps all cues in one voice, even a math-only caption", async () => {
  const rows = parseSrt(srt);
  assert.deepEqual(
    rows.map((r) => r.text),
    ["வணக்கம் மாணவர்களே!", sum],
  );
  assert.deepEqual(
    rows.map((r) => r.fixed),
    [
      [0.75, 4],
      [5.25, 9.5],
    ],
  );
  const clips = rows.map((row) => ({
    ...row,
    pcm: new Float32Array(R).fill(0.25),
  }));
  const audio = await mix(
    plan(clips, 10, 0.48),
    10,
    new AbortController().signal,
  );
  assert.equal(audio.length, 10 * R);
  assert.equal(audio[0.75 * R], 0.25);
  assert.equal(audio[5.25 * R], 0.25);
  assert.ok(audio.subarray(4 * R, 5.25 * R).every((x) => x === 0));
});
