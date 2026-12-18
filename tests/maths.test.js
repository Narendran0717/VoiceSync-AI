import { test } from "node:test";
import assert from "node:assert/strict";
import { parse, parseSrt, speechText } from "../core.js";
function verify(source, language, expected) {
  const row = parseSrt(
    "1\n00:00:01,450 --> 00:00:14,250\n" + source,
    language,
  )[0];
  assert.deepEqual(row.fixed, [1.45, 14.25]);
  if (language === "en") assert.equal(row.text, source);
  assert.equal(speechText(row, language), expected);
  assert.equal(speechText(parse(source, language)[0], language), expected);
}
test("ZoomIn speaks the arguments without changing the displayed SRT cue", () => {
  const line = "Type ZoomIn(0,-3,12,6) and press Enter.";
  const expected =
    "Type Zoom in of zero, minus three, twelve, six and press Enter.";
  const [row] = parseSrt("62\n00:06:34,225 --> 00:06:38,325\n" + line);
  assert.equal(speechText(row, "en"), expected);
  assert.equal(row.text, line);
  assert.deepEqual(row.fixed, [394.225, 398.325]);
  assert.equal(speechText(parse(line)[0], "en"), expected);
});

test("ZoomIn keeps separate signed coordinates and decimals", () => {
  verify(
    "ZoomIn (−2, -3, 100, 600)",
    "en",
    "Zoom in of minus two, minus three, one hundred, six hundred",
  );
  verify(
    "zoomin[.5, -0.25, +12, 6]",
    "en",
    "Zoom in of zero point five, minus zero point two five, plus twelve, six",
  );
  verify(
    "ZoomIn(2) and ZoomIn(3)",
    "en",
    "Zoom in of two and Zoom in of three",
  );
  verify(
    "Use ZoomIn to set a clear view.",
    "en",
    "Use ZoomIn to set a clear view.",
  );
});

for (const [formula, expected] of [
  [
    "10ⁿ⁻¹",
    "ten raised to the power of open bracket en minus one close bracket",
  ],
  ["10ⁿ − 1", "ten raised to the power of en, minus one"],
  ["∠ABC = 90°", "angle ay bee see equals ninety degrees"],
  ["2x + 3 = 7", "two times ex plus three equals seven"],
  ["2ab", "two times ay times bee"],
  ["πr²", "pi times ar squared"],
  ["a² − b²", "ay squared minus bee squared"],
  ["1 cm = 10 mm", "one centimetre equals ten millimetres"],
  ["a:b=c:d", "ay is to bee equals see is to dee"],
  [
    "sin² θ + cos² θ = 1",
    "sine squared theta plus cosine squared theta equals one",
  ],
  ["x₁² + y₂²", "ex sub one squared plus why sub two squared"],
  ["A ∩ B", "ay intersection bee"],
  ["∛27 = 3", "cube root of twenty-seven equals three"],
  ["√25 = 5", "square root of twenty-five equals five"],
  ["A = \\pi r^{2}", "ay equals pi times ar squared"],
  ["½", "one half"],
  ["a²+b²=c²", "ay squared plus bee squared equals see squared"],
  ["2(l+b)", "two times open bracket el plus bee close bracket"],
  ["Find the area A = πr².", "Find the area ay equals pi times ar squared."],
])
  test("English notation " + formula, () => verify(formula, "en", expected));
for (const [formula, expected] of [
  ["A = πr²", "ஏ சமம் பை பெருக்கல் ஆர் வர்க்கம்"],
  ["a²+b²=c²", "ஏ வர்க்கம் கூட்டல் பி வர்க்கம் சமம் சி வர்க்கம்"],
  ["2x + 3 = 7", "இரண்டு பெருக்கல் எக்ஸ் கூட்டல் மூன்று சமம் ஏழு"],
  ["∠ABC = 90°", "கோணம் ஏ பி சி சமம் தொண்ணூறு பாகை"],
  ["sin² θ + cos² θ = 1", "சைன் வர்க்கம் தீட்டா கூட்டல் கோசைன் வர்க்கம் தீட்டா சமம் ஒன்று"],
  ["√25 = 5", "வர்க்கமூலம் இருபத்து ஐந்து சமம் ஐந்து"],
])
  test("Tamil notation " + formula, () => verify(formula, "ta", expected));
