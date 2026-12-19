import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { normalizeIndianEnglishNumbers as normalize } from "../indian-english.js";
import {
  parseSrt,
  speechText,
  parse,
  spoken,
  plan,
  issue,
  mix,
  R,
} from "../core.js";

const largest =
  "nine crore ninety-nine lakh ninety-nine thousand nine hundred and ninety-nine";
const example = "seventy lakh five thousand three hundred and eighty";
const cue = (text) =>
  parseSrt("42\n00:00:01,250 --> 00:00:02,250\n" + text, "en")[0];

for (const [input, expected] of [
  ["10,00,000", "ten lakh"],
  ["9,99,99,999", largest],
  [
    "9,09,99,999",
    "nine crore nine lakh ninety-nine thousand nine hundred and ninety-nine",
  ],
  ["70,05,380", example],
  ["7005380", example],
  ["7,005,380", example],
  ["5,000", "five thousand"],
  ["999", "nine hundred and ninety-nine"],
  ["0", "zero"],
  ["20,00,00,001", "twenty crore one"],
  ["1,00,100", "one lakh one hundred"],
  ["10,000,000", "one crore"],
  ["1,01,001", "one lakh one thousand one"],
  ["write 9 in every box", "write nine in every box"],
  ["digits are 0 to 9", "digits are zero to nine"],
  [
    "Now, 5,000, 999, and 0.",
    "Now, five thousand, nine hundred and ninety-nine, and zero.",
  ],
  ["10,00,000 (ten lakh), again 10,00,000.", "ten lakh, again ten lakh."],
  [
    "ten lakh (10,00,000) and 5,000 (FIVE THOUSAND).",
    "ten lakh and five thousand.",
  ],
  ["10,00,000 ten lakh.", "ten lakh."],
  ["10,00,000 (one lakh).", "ten lakh (one lakh)."],
  [
    "9,99,99,999. Read it: " + largest + ".",
    largest + ". Read it: " + largest + ".",
  ],
]) {
  test("Indian English SRT: " + input, () => {
    const row = cue(input);
    assert.equal(normalize(input), expected);
    assert.equal(speechText(row, "en"), expected);
    assert.equal(row.text, input);
    assert.deepEqual(row.fixed, [1.25, 2.25]);
  });
}

test("structured values are preserved, then maths is expanded only for speech", () => {
  const utterance = {
    "1.25 + 2.75 = 4":
      "one point two five plus two point seven five equals four",
    "10^6": "ten raised to the power of six",
    "2+2=4": "two plus two equals four",
    "(n − 1)": "open bracket en minus one close bracket",
    "x² + 4": "ex squared plus four",
    "f(12,3)": "ef of open bracket twelve, three close bracket",
    "1/2": "one over two",
    "3 × 4 = 12": "three times four equals twelve",
    "f(x) = 2x + 3":
      "ef of open bracket ex close bracket equals two times ex plus three",
    "10^(n−1)":
      "ten raised to the power of open bracket en minus one close bracket",
    "10^n - 1": "ten raised to the power of en, minus one",
    "5 x 10^6 = 5,000,000":
      "five times ten raised to the power of six equals fifty lakh",
  };
  for (const token of [
    "0.07",
    "1.25 + 2.75 = 4",
    "70,05,380.25",
    ".5",
    "12,34",
    "9,99,999,99",
    "20-06-2026",
    "2026/01/05",
    "16 December 2026",
    "June 1, 2025",
    "09:05:01",
    "5:00pm",
    "ID: 12345",
    "00123",
    "STU-1234",
    "A123",
    "8B",
    "room_42",
    "#1234",
    "10^6",
    "2+2=4",
    "(n − 1)",
    "x² + 4",
    "f(12,3)",
    "1/2",
    "3 × 4 = 12",
    "f(x) = 2x + 3",
    "10^(n−1)",
    "10^n - 1",
    "5 x 10^6 = 5,000,000",
  ]) {
    const input = token + ", then 5,000.";
    assert.equal(normalize(input), token + ", then five thousand.");
    assert.equal(cue(input).text, input);
    assert.equal(
      speechText(cue(input), "en"),
      (utterance[token] ?? token) + ", then five thousand.",
    );
  }
});

test("plain text and Tamil keep the existing speech paths", () => {
  assert.equal(speechText(parse("7005380")[0], "en"), spoken("7005380", "en"));
  const tamil = parseSrt("00:00:00,000 --> 00:00:05,000\n10,00,000", "ta")[0];
  assert.equal(speechText(tamil, "ta"), "பத்து லட்சம்");
});

test("long number can use following silence and keeps both endpoints", async () => {
  const row = cue("9,99,99,999");
  const timeline = plan(
    [{ ...row, pcm: new Float32Array(2 * R + 1) }],
    3,
    0.28,
  );
  assert.equal(issue(timeline, 3), "");
  const details = [];
  await mix(timeline, 3, new AbortController().signal, details);
  assert.equal(details[0].borrowed, 0.75);
  assert.ok(details[0].speed < 2);
  assert.deepEqual([timeline[0].start, timeline[0].end], row.fixed);
});

// Point CLASS6_SRT at the original file. Keep the uploaded lesson out of the site.
test(
  "Class6_Numbers_English.srt: original bytes, 40 cues and spoken examples",
  { skip: !process.env.CLASS6_SRT },
  () => {
    const bytes = readFileSync(process.env.CLASS6_SRT);
    assert.equal(
      createHash("sha256").update(bytes).digest("hex"),
      "9c2a710666aa81db60322a2d576bd864a3ec0a09df1dbf2468048a8aaeca95bf",
    );
    const input = bytes.toString("utf8");
    const rows = parseSrt(input);
    assert.equal(rows.length, 40);
    const blocks = input.trim().split(/\r?\n\r?\n/);
    const millis = (t) => {
      const [h, m, s, ms] = t.split(/[:,]/).map(Number);
      return ((h * 60 + m) * 60 + s) * 1000 + ms;
    };
    const lines = rows.map((row, i) => {
      const [id, times, text] = blocks[i].split(/\r?\n/);
      const line = speechText(row, "en");
      assert.equal(Number(id), i + 1);
      assert.equal(row.text, text);
      assert.deepEqual(
        row.fixed.map((s) => Math.round(s * 1000)),
        times.split(" --> ").map(millis),
      );
      assert.doesNotMatch(line, /\d,\d/);
      return line;
    });
    assert.equal(
      lines[2],
      "Our digits are zero to nine. The first digit of a number cannot be zero.",
    );
    assert.equal(
      lines[4],
      "Fill the other six places with zero. We get ten lakh.",
    );
    assert.equal(lines[6], "We get " + largest + ". Read it: " + largest + ".");
    assert.equal(lines[16], "Write nine in every box of this row.");
    assert.equal(
      lines[23],
      "Write " +
        example +
        " with commas: " +
        example +
        ". Put one digit in each place.",
    );
    assert.equal(
      lines[26],
      "Face value of five is just five. Its place value is five thousand.",
    );
    assert.equal(
      lines[28],
      "Type the formula for the number. When k equals three, N equals " +
        example +
        ".",
    );
    assert.equal(
      lines[37],
      "Extra case two: k equals five. In seventy-five lakh three hundred and eighty the place value of five is five lakh.",
    );
  },
);
