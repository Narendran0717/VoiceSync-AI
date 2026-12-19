import { maths } from "./maths.js";
import words from "number-to-words";
import { normalizeIndianEnglishNumbers } from "./indian-english.js";
import { languageFor, tamilSpoken } from "./tamil.js";
export const R = 24000;
export const styles = {
  Natural: [1, 0.28],
  Friendly: [1.03, 0.35],
  Professional: [1.05, 0.22],
  Teacher: [1, 0.48],
  Storytelling: [1, 0.62],
  Calm: [1, 0.56],
  Presentation: [1, 0.4],
};
export const clock = (t) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
const num = (n) =>
  n.length > 15 || /^0\d/.test(n)
    ? [...n].map((x) => words.toWords(+x)).join(" ")
    : words.toWords(+n).replace(/hundred (?=[a-z])/g, "hundred and ");
export function spoken(s, language = languageFor(s)) {
  if (language === "ta") return tamilSpoken(s);
  s = maths(s, "en");
  if (/\d,\d{2},\d/.test(s)) s = normalizeIndianEnglishNumbers(s);
  return englishSymbols(s.replace(/(?<=\d),(?=\d{3}\b)/g, ""))
    .replace(/\d+(\.\d+)?/g, (n) => {
      let [a, b] = n.split(".");
      return num(a) + (b ? " point " + [...b].map(num).join(" ") : "");
    })
    .replace(/\s+/g, " ")
    .trim();
}
function englishSymbols(s) {
  return s
    .replace(
      /≤|≥|≠|±|π|∞/g,
      (x) =>
        " " +
        {
          "≤": "less than or equal to",
          "≥": "greater than or equal to",
          "≠": "not equal to",
          "±": "plus or minus",
          π: "pi",
          "∞": "infinity",
        }[x] +
        " ",
    )
    .replace(/\bHCF\b/gi, "highest common factor")
    .replace(/\bLCM\b/gi, "least common multiple")
    .replace(/(?<=\d)\s*x(?=\s*\d)/gi, " times ")
    .replace(
      /[×*÷/+−=%²³√<>^]|-(?=\s*\d)/g,
      (x) =>
        " " +
        {
          "×": "times",
          "*": "times",
          "÷": "divided by",
          "/": "over",
          "+": "plus",
          "−": "minus",
          "-": "minus",
          "=": "equals",
          "%": "percent",
          "²": "squared",
          "³": "cubed",
          "√": "square root of",
          "<": "less than",
          ">": "greater than",
          "^": "to the power of",
        }[x] +
        " ",
    );
}
export function speechText(row, language) {
  if (language !== "en") return row.text;
  const text = row.srt
    ? normalizeIndianEnglishNumbers(maths(row.text, "en"), englishSymbols)
    : row.text;
  // Keep the name in the script and captions. Give the English tokenizer
  // distinct syllables even for the common "Geogbra" spelling.
  return text.replace(/\bgeo[\s-]?ge?bra\b/gi, "Geo Jeebra");
}
const sec = (s) =>
  s
    .replace(",", ".")
    .split(":")
    .reduce((a, b) => 60 * a + Number(b), 0);
export function parse(s, language = languageFor(s)) {
  const rows = [];
  for (const line of s
    .split(/\n/)
    .map((x) => x.trim())
    .filter(Boolean)) {
    const m = line.match(/^\[([\d:.]+)\s*[-–—]\s*([\d:.]+)\]\s*(.+)/);
    if (!m && line.startsWith("["))
      throw Error("Use [00:00–00:08] followed by narration.");
    if (
      m &&
      [m[1], m[2]].some(
        (x) =>
          !/^((?:\d+:)?[0-5]?\d:)?\d+(?:\.\d+)?$/.test(x) ||
          (x.includes(":") && Number(x.split(":").at(-1)) >= 60),
      )
    )
      throw Error("Check the minutes and seconds in your timestamps.");
    const parts = m
      ? [m[3]]
      : [
          ...new Intl.Segmenter(language, { granularity: "sentence" }).segment(
            line,
          ),
        ].map((x) => x.segment);
    for (const text of parts)
      rows.push({
        text: spoken(text, language),
        fixed: m ? [sec(m[1]), sec(m[2])] : null,
      });
    rows.at(-1).paragraph = true;
  }
  return rows;
}
// Unlike alignment hints, narration cues must retain both ends of every
// interval. Reject broken blocks instead of silently dropping spoken lines.
export function parseSrt(source, language = languageFor(source)) {
  const input = source.replace(/\r\n?/g, "\n").trim();
  if (!input) throw Error("The SRT file has no captions.");
  if (input.includes("\uFFFD") || input.includes("\0"))
    throw Error("Save your SRT file as UTF-8 and try again.");
  const rows = [];
  for (const block of input.split(/\n(?:[ \t]*\n)+/)) {
    const lines = block.split("\n").map((s) => s.trim());
    if (/^\d+$/.test(lines[0])) lines.shift();
    const label = "Caption " + (rows.length + 1);
    const times = lines
      .shift()
      .match(
        /^(\d{1,3}:[0-5]\d:[0-5]\d[.,]\d{1,3})\s*-->\s*(\d{1,3}:[0-5]\d:[0-5]\d[.,]\d{1,3})(?:\s+[XY][12]:\d+)*$/i,
      );
    if (!times)
      throw Error(label + " needs times like 00:00:01,000 --> 00:00:03,500.");
    const start = sec(times[1]),
      end = sec(times[2]);
    if (end <= start) throw Error(label + " must end after it starts.");
    if (start < (rows.at(-1)?.fixed[1] ?? 0))
      throw Error(label + " overlaps the previous caption or is out of order.");
    if (end * R * Float32Array.BYTES_PER_ELEMENT > 512 * 1024 ** 2)
      throw Error(
        label +
          " exceeds the audio buffer limit. Split the SRT into shorter files.",
      );
    if (lines.some((line) => line.includes("-->")))
      throw Error("Add a blank line after caption " + (rows.length + 1) + ".");
    const sourceText = lines.join("\n");
    const caption = lines
      .join(" ")
      .replace(
        /<\/?(?:b|i|u|s|font|br|span|ruby|rt)\b[^>]*>|\{\\[^}]*\}/gi,
        " ",
      )
      .replace(/&(?:nbsp|#160);/gi, " ")
      .replace(
        /&(?:lt|gt|amp|quot|apos|#39);/g,
        (entity) =>
          ({
            "&lt;": "<",
            "&gt;": ">",
            "&amp;": language === "ta" ? "மற்றும்" : "and",
            "&quot;": '"',
            "&apos;": "'",
            "&#39;": "'",
          })[entity],
      )
      .replace(/\s+/g, " ")
      .trim();
    const text = language === "ta" ? tamilSpoken(caption) : caption;
    if (!text) throw Error(label + " needs narration text.");
    rows.push({
      text,
      sourceText,
      fixed: [start, end],
      srt: true,
      paragraph: true,
    });
  }
  return rows;
}
export function subtitles(s) {
  return s
    .replaceAll("\r", "")
    .split(/\n\n+/)
    .flatMap((x) => {
      const m = x.match(/([\d:.,]+)\s*-->\s*([\d:.,]+).*\n([\s\S]+)/);
      return m
        ? [
            {
              t: sec(m[1]),
              text: m[3].replace(/<[^>]+>/g, ""),
              kind: "Caption",
            },
          ]
        : [];
    });
}
export function join(chunks, gap = 0) {
  const a = new Float32Array(
    chunks.reduce((n, x) => n + x.length, 0) +
      Math.max(0, chunks.length - 1) * gap,
  );
  let p = 0;
  for (const x of chunks) {
    a.set(x, p);
    p += x.length + gap;
  }
  return a;
}
export function speechBounds(pcm) {
  let start = 0,
    end = pcm.length;
  while (start < end && Math.abs(pcm[start]) < 0.003) start++;
  while (end > start && Math.abs(pcm[end - 1]) < 0.003) end--;
  return [start, end];
}
// An early stop prediction can still leave a loud final frame. Check the
// untrimmed signal, before any fade could disguise that failure.
export function needsRetake(pcm, text) {
  const frame = Math.min(pcm.length, R / 50);
  let energy = 0;
  for (let i = pcm.length - frame; i < pcm.length; i++) energy += pcm[i] ** 2;
  if (energy > frame * 0.01 ** 2) return true;
  const [start, end] = speechBounds(pcm);
  const words = text.match(/[a-z]+/gi) || [];
  return (
    end - start <
    R *
      Math.max(/\bGeo Jeebra\b/i.test(text) ? 0.75 : 0.08, words.length * 0.11)
  );
}

export const maxReferenceSeconds = 300;
export function reference(a, from) {
  if (a.length > maxReferenceSeconds * R)
    throw Error(
      "Original voice can be up to 5 minutes. Choose a shorter recording.",
    );
  // PocketTTS accepts ten seconds. Search for speech bounded by pauses
  // instead of taking the densest window, which often cuts through words.
  const frame = R / 50,
    limit = 500;
  const offset = from == null ? 0 : Math.max(0, Math.round(from * R));
  const input = from == null ? a : a.subarray(offset, offset + 10 * R);
  let peak = 0;
  for (const x of input) peak = Math.max(peak, Math.abs(x));
  if (peak < 0.008) throw Error("Almost silent. Record a clear solo voice.");
  const active = [],
    count = [0],
    damage = [0];
  for (let i = 0; i < input.length; i += frame) {
    let e = 0,
      clipped = 0;
    for (let j = i; j < Math.min(i + frame, input.length); j++) {
      e += input[j] ** 2;
      if (Math.abs(input[j]) > 0.998) clipped++;
    }
    const speech = e / frame > (peak * 0.021) ** 2;
    active.push(speech);
    count.push(count.at(-1) + Number(speech));
    damage.push(damage.at(-1) + Number(clipped > 1));
  }
  let best = -Infinity,
    start = 0,
    end = 0;
  const consider = (l, r) => {
    const speech = count[r] - count[l];
    if (speech < 80) return;
    const quietStart = l === 0 || count[l + 3] === count[l];
    const quietEnd = count[r] === count[r - 5];
    const score =
      speech -
      3 * (damage[r] - damage[l]) +
      (quietStart ? 50 : 0) +
      (quietEnd ? 75 : 0);
    if (score > best) {
      best = score;
      start = l;
      end = r;
    }
  };
  for (let l = 0; l < active.length; l++) {
    if (l && (from != null || (!active[l] && !active[l + 3]))) continue;
    const last = Math.min(l + limit, active.length);
    consider(l, last);
    // Also allow a slightly shorter take ending in a natural pause.
    for (let r = last - 1; r >= Math.max(l + 80, last - 90); r--) {
      if (active[r - 6] && count[r] === count[r - 5]) consider(l, r);
    }
  }
  if (!end)
    throw Error(
      "Too little speech. Choose a clearer recording with more speech.",
    );
  while (start + 3 < end && !active[start] && count[start + 4] === count[start])
    start++;
  while (end > start + 5 && count[end] === count[end - 6]) end--;
  const pcm = input.subarray(start * frame, end * frame);
  let clipped = 0;
  peak = 0;
  for (const x of pcm) {
    peak = Math.max(peak, Math.abs(x));
    if (Math.abs(x) > 0.998) clipped++;
  }
  const gain = Math.min(4, 0.88 / peak);
  return {
    start: (offset + start * frame) / R,
    pcm: pcm.map((x) => x * gain),
    quality:
      clipped / pcm.length > 0.002
        ? "Clipping detected · try a quieter take"
        : count[end] - count[start] < 200
          ? "Short sample · longer is better"
          : peak < 0.08
            ? "Low level · speak closer"
            : "Good signal",
  };
}
// Waveform-similarity overlap-add. Seek near the expected source phase.
export function stretch(x, n) {
  if (n === x.length) return x;
  const y = new Float32Array(n),
    hop = 480,
    over = 240;
  y.set(x.subarray(0, Math.min(n, hop)));
  for (let p = hop; p < n; p += hop) {
    const count = Math.min(hop, n - p),
      ideal = Math.round((p * x.length) / n);
    let best = Math.max(over, Math.min(x.length - count, ideal)),
      max = -Infinity;
    for (
      let q = Math.max(over, ideal - 210);
      q <= Math.min(ideal + 210, x.length - count);
      q += 3
    ) {
      let dot = 0,
        energy = 1e-9;
      for (let k = 1; k <= over; k += 4) {
        dot += y[p - k] * x[q - k];
        energy += x[q - k] ** 2;
      }
      const c = dot / Math.sqrt(energy) - 0.00002 * Math.abs(q - ideal);
      if (c > max) {
        max = c;
        best = q;
      }
    }
    // The last hop must include the actual end of the recording, even
    // when the best overlap occurs earlier in a sustained final syllable.
    if (p + count === n && x.length >= count + over) best = x.length - count;
    for (let k = 1; k <= over; k++)
      y[p - k] += (x[best - k] - y[p - k]) * (1 - k / over);
    y.set(x.subarray(best, best + count), p);
  }
  return y;
}
export function wav(a) {
  const bytes = new ArrayBuffer(44 + 2 * a.length),
    d = new DataView(bytes);
  for (const [offset, s] of [
    [0, "RIFF"],
    [8, "WAVEfmt "],
    [36, "data"],
  ])
    for (let i = 0; i < s.length; i++) d.setUint8(offset + i, s.charCodeAt(i));
  for (const [i, v] of [
    [4, 36 + 2 * a.length],
    [16, 16],
    [24, R],
    [28, R * 2],
    [40, a.length * 2],
  ])
    d.setUint32(i, v, true);
  for (const [i, v] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ])
    d.setUint16(i, v, true);
  for (let i = 0; i < a.length; i++)
    d.setInt16(44 + i * 2, 32767 * Math.max(-1, Math.min(a[i], 1)), true);
  return new Blob([bytes], { type: "audio/wav" });
}
const terms = (s) =>
  new Set(
    (
      spoken(s)
        .toLowerCase()
        .match(/[a-z0-9\p{Script=Tamil}]+/gu) || []
    ).filter(
      (x) =>
        !"a the is of and to in this that for we are it".split(" ").includes(x),
    ),
  );
export function plan(rows, total, pause, evidence = []) {
  const lengths = rows.map((r) => r.pcm.length / R);
  let rest = lengths.reduce((a, b) => a + b, 0),
    prev = 0;
  const scale = Math.min(1, total / rest),
    spare = Math.max(0, total - rest);
  const gaps = rows.map((r, i) =>
    i === rows.length - 1 ? 0 : r.paragraph ? 1 + Math.min(1, pause) : 1,
  );
  const sum = gaps.reduce((a, b) => a + b, 0) || 1;
  let base = 0;
  return rows.map((r, i) => {
    const len = lengths[i];
    let start = base,
      kind = "Estimated",
      best = 0;
    const w = terms(r.text);
    for (const e of evidence) {
      if (e.t < prev - 0.001 || e.t > total - rest * scale) continue;
      if (!e.text) continue;
      const similarity = Math.max(
        ...e.text.split(/\n/).map((line) => {
          const v = terms(line),
            n = [...w].filter((x) => v.has(x)).length;
          return n >= 2 ? (2 * n) / (v.size + w.size) : 0;
        }),
      );
      const score = similarity - (0.18 * Math.abs(e.t - base)) / total;
      if (score > 0.28 && score > best) {
        start = e.t;
        best = score;
        kind = e.kind;
      }
    }
    if (!best && evidence.length) {
      const nearest = evidence
        .filter((e) => !e.text && e.t >= prev && e.t <= total - rest * scale)
        .sort((a, b) => Math.abs(a.t - base) - Math.abs(b.t - base))[0];
      if (
        nearest &&
        Math.abs(nearest.t - base) < Math.max(1.2, (spare / sum) * 0.75)
      ) {
        start = nearest.t;
        kind = nearest.kind + " · estimate";
      }
    }
    start = Math.max(prev, start);
    let end = start + len * scale;
    if (r.fixed) {
      [start, end] = r.fixed;
      kind = r.srt ? "SRT timestamp" : "Script time";
    }
    rest -= len;
    prev = end;
    base += len * scale + (gaps[i] * spare) / sum;
    return { ...r, start, end, kind };
  });
}
export function issue(rows, total) {
  for (const [i, r] of rows.entries()) {
    if (
      !Number.isFinite(r.start + r.end) ||
      r.start < 0 ||
      r.end <= r.start ||
      r.end > total + 0.00001 ||
      r.start < (rows[i - 1]?.end || 0) - 0.00001
    )
      return (
        "Check segment " + (i + 1) + " for overlap or times outside the video."
      );
    if (!r.srt && r.pcm.length / R > (r.end - r.start) * 1.18001)
      return (
        "Segment " +
        (i + 1) +
        " needs more time. Extend it or shorten the script."
      );
  }
  return "";
}
// Use quiet space between phrases before accelerating words in a tight cue.
// Keep at least 140 ms of every long pause and leave both edges untouched.
function reducePauses(pcm, n) {
  if (pcm.length <= n) return pcm;
  const keep = Math.round(0.14 * R);
  const pauses = [];
  let quiet = 0,
    available = 0;
  for (let i = 0; i < pcm.length; i++) {
    if (Math.abs(pcm[i]) < 0.001) {
      quiet++;
      continue;
    }
    if (quiet > keep && i > quiet) {
      pauses.push({ at: i - quiet + keep / 2, spare: quiet - keep });
      available += quiet - keep;
    }
    quiet = 0;
  }
  if (!available) return pcm;
  const cut = Math.min(pcm.length - n, available);
  const parts = [];
  let start = 0,
    used = 0,
    removed = 0;
  for (const { at, spare } of pauses) {
    used += spare;
    const next = Math.round((cut * used) / available);
    parts.push(pcm.subarray(start, at));
    start = at + next - removed;
    removed = next;
  }
  parts.push(pcm.subarray(start));
  return join(parts);
}

// Use several moderate compression passes to avoid large jumps between
// adjacent analysis windows on unusually dense captions.
export function fitSpeech(pcm, n) {
  return compress(reducePauses(pcm, n), n);
}
function compress(pcm, n) {
  if (pcm.length <= n) return pcm;
  if (n < 1) throw Error("Caption needs at least one audio sample.");
  while (pcm.length > 2 * n) pcm = stretch(pcm, Math.ceil(pcm.length / 2));
  return stretch(pcm, n);
}

export const maxGapSeconds = 1.5;
export async function mix(rows, total, signal, details = []) {
  const fail = issue(rows, total);
  if (fail) throw Error(fail);
  const a = new Float32Array(Math.round(total * R));
  for (const [i, r] of rows.entries()) {
    signal.throwIfAborted();
    const p = Math.round(r.start * R);
    if (r.srt && !r.pcm.length) {
      details[i] = { endSample: p, speed: 1, borrowed: 0 };
      continue;
    }
    const slot = Math.round(r.end * R) - p;
    let pcm = r.pcm,
      n = slot;
    if (r.srt) {
      pcm = reducePauses(pcm, slot);
      // Preserve starts. Use only the following gap and leave a breath
      // before the next cue. Never spill beyond the video.
      if (pcm.length > 1.5 * slot) {
        const limit = rows[i + 1]
          ? Math.round(rows[i + 1].start * R) - Math.round(0.08 * R)
          : a.length;
        n = Math.max(slot, Math.min(slot + maxGapSeconds * R, limit - p));
      }
    }
    const fitted = r.srt
      ? compress(pcm, n)
      : stretch(pcm, Math.min(n, pcm.length));
    a.set(fitted, p);
    details[i] = {
      endSample: p + fitted.length,
      speed: pcm.length / fitted.length,
      borrowed: Math.max(0, fitted.length - slot) / R,
    };
    if (fitted.length !== r.pcm.length)
      await new Promise((done) => setTimeout(done, 0));
  }
  return a;
}
