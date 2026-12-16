import { test } from "node:test";
import assert from "node:assert/strict";
import {
  spoken,
  parse,
  R,
  issue,
  plan,
  mix,
  stretch,
  wav,
  reference,
  subtitles,
  join,
} from "../core.js";
const fixture = (text = "First. Second.") =>
  parse(text).map((x) => ({ ...x, pcm: new Float32Array(R).fill(0.2) }));
test("HCF and LCM", () => {
  assert.equal(
    spoken("Find the HCF of 20, 360 and 480."),
    "Find the highest common factor of twenty, three hundred and sixty and four hundred and eighty.",
  );
  assert.equal(spoken("LCM"), "least common multiple");
});
test("decimals, division and multiplication", () =>
  assert.equal(
    spoken("5.07 + 2 × 3 = 11.07. 1/2."),
    "five point zero seven plus two times three equals eleven point zero seven. one over two.",
  ));
test("long script retains the last sentence", () => {
  const r = parse("This is a test. ".repeat(1200) + "End.");
  assert.equal(r.length, 1201);
  assert.equal(r.at(-1).text, "End.");
});
test("fixed timestamps", () =>
  assert.deepEqual(parse("[00:08–00:20] Hello.")[0].fixed, [8, 20]));
test("reject bad time", () => assert.throws(() => parse("[00:99–00:40] Hi")));
test("overlap warning", () =>
  assert.match(
    issue(plan(fixture("[00:00–00:02] A\n[00:01–00:04] B"), 5, 0.4), 5),
    /overlap/,
  ));
test("no clipping a long segment", () =>
  assert.match(issue(plan(fixture(), 1, 0.5), 1), /more time/));
test("fit first and last", () => {
  const r = plan(fixture(), 10, 0.4);
  assert.equal(r[0].start, 0);
  assert.equal(r[1].end, 10);
});
test("scene snapping", () =>
  assert.equal(
    plan(fixture(), 5, 0.3, [{ t: 3.7, kind: "Scene" }])[1].start,
    3.7,
  ));
test("math caption match", () => {
  const e = subtitles("1\n00:00:04,000 --> 00:00:07,000\n2 × 5 = 10");
  assert.equal(
    plan(fixture("Welcome. Two times five equals ten."), 18, 0.5, e)[1].start,
    4,
  );
});
test("slide OCR line match", () =>
  assert.equal(
    plan(fixture("Welcome. Three plus four equals seven."), 10, 0.4, [
      { t: 2, kind: "Slide", text: "Addition\n3+4=7" },
    ])[1].start,
    2,
  ));
test("silent reference fails", () =>
  assert.throws(() => reference(new Float32Array(R * 10))));
test("30s recording selects 10s", () =>
  assert.equal(
    reference(new Float32Array(R * 30).fill(0.3)).pcm.length,
    R * 10,
  ));
test("pitch and output length", () => {
  const x = Float32Array.from({ length: R }, (_, i) =>
    Math.sin((i * 2 * Math.PI * 250) / R),
  );
  const a = stretch(x, 20000);
  assert.equal(a.length, 20000);
  const cycles = a.filter((v, i) => v > 0 && a[i - 1] <= 0).length;
  assert.ok(Math.abs((cycles * R) / a.length - 250) < 3);
});
test("wav sample lengths", () =>
  assert.equal(
    wav(
      join(
        fixture().map((x) => x.pcm),
        120,
      ),
    ).size,
    44 + 2 * (2 * R + 120),
  ));
test("timed mix silence and activity", async () => {
  const a = await mix(
    plan(fixture(), 600, 0.4),
    600,
    new AbortController().signal,
  );
  assert.equal(a.length, 600 * R);
  assert.equal(a[300 * R], 0);
  assert.ok(a[599 * R] > 0.1);
});
test("cancellation", async () =>
  await assert.rejects(mix(plan(fixture(), 5, 0.4), 5, AbortSignal.abort())));
test("skip a late scene with too little room for natural speed",()=>{
 const r=plan(fixture(),5,.4,[{t:4.12,kind:"Scene"}])
 assert.equal(issue(r,5),"")
 assert.equal(r[1].end,5)
})
test("all seven voice presets run at or above 1x", async () => {
  const { styles } = await import("../core.js");
  assert.equal(Object.keys(styles).length, 7);
  for (const [speed] of Object.values(styles)) assert.ok(speed >= 1);
});
test("five minutes of base audio including speech only near the end", () => {
  const recording = new Float32Array(300 * R);
  recording.fill(0.25, 290 * R);
  const selected = reference(recording);
  assert.ok(selected.start > 289);
  assert.equal(selected.pcm.length, 10 * R);
  assert.throws(() => reference(new Float32Array(301 * R)), /5 minutes/);
});
test("video timeline has no ten-minute cap", () => {
  const rows = plan(fixture(), 1200, 0.48);
  assert.equal(rows.at(-1).end, 1200);
  assert.equal(issue(rows, 1200), "");
});
