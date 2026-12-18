// Convert mathematical notation to an utterance before the normal number pass.
// No evaluation, translation of prose, or modification of subtitle timestamps.
const symbols = {
  "+": ["plus", "கூட்டல்"],
  "-": ["minus", "கழித்தல்"],
  "±": ["plus or minus", "கூட்டல் அல்லது கழித்தல்"],
  "∓": ["minus or plus", "கழித்தல் அல்லது கூட்டல்"],
  "×": ["times", "பெருக்கல்"],
  "÷": ["divided by", "வகுத்தல்"],
  "/": ["over", "வகுத்தல்"],
  "=": ["equals", "சமம்"],
  "≠": ["is not equal to", "சமமில்லை"],
  "≈": ["is approximately equal to", "தோராயமாக சமம்"],
  "<": ["less than", "சிறியது"],
  ">": ["greater than", "பெரியது"],
  "≤": ["is less than or equal to", "சிறியது அல்லது சமம்"],
  "≥": ["is greater than or equal to", "பெரியது அல்லது சமம்"],
  "∝": ["is proportional to", "நேர்விகிதம்"],
  ":": ["is to", "விகிதம்"],
  π: ["pi", "பை"],
  θ: ["theta", "தீட்டா"],
  Δ: ["delta", "டெல்டா"],
  Σ: ["sum of", "கூட்டுத்தொகை"],
  "√": ["square root of", "வர்க்கமூலம்"],
  "∛": ["cube root of", "கனமூலம்"],
  "∞": ["infinity", "முடிவிலி"],
  "∠": ["angle", "கோணம்"],
  "∥": ["is parallel to", "இணையாக உள்ளது"],
  "⊥": ["is perpendicular to", "செங்குத்தாக உள்ளது"],
  "∼": ["is similar to", "வடிவொத்தது"],
  "≅": ["is congruent to", "சர்வசமம்"],
  "∅": ["empty set", "வெற்றுக்கணம்"],
  "∪": ["union", "சேர்ப்பு"],
  "∩": ["intersection", "வெட்டு"],
  "⊆": ["is a subset of", "உட்கணம்"],
  "⊂": ["is a proper subset of", "தகு உட்கணம்"],
  "∈": ["belongs to", "உறுப்பாகும்"],
  "∉": ["does not belong to", "உறுப்பல்ல"],
  "△": ["symmetric difference", "சமச்சீர் வித்தியாசம்"],
  "→": ["maps to", "இலிருந்து"],
  "°": ["degrees", "பாகை"],
  "%": ["percent", "சதவீதம்"],
  "′": ["prime", "பிரைம்"],
  "″": ["double prime", "இரட்டை பிரைம்"],
  "₹": ["rupees", "ரூபாய்"],
  "(": ["open bracket", "அடைப்புக்குறி தொடக்கம்"],
  ")": ["close bracket", "அடைப்புக்குறி முடிவு"],
  "^": ["raised to the power of", "அடுக்கு"],
  _: ["sub", "கீழ்க்குறி"],
  "½": ["one half", "அரை"],
  "¼": ["one quarter", "கால்"],
  "¾": ["three quarters", "முக்கால்"],
  sin: ["sine", "சைன்"],
  cos: ["cosine", "கோசைன்"],
  tan: ["tangent", "டேன்ஜென்ட்"],
  cot: ["cotangent", "கோடேன்ஜென்ட்"],
  sec: ["secant", "சீக்கன்ட்"],
  cosec: ["cosecant", "கோசீக்கன்ட்"],
  log: ["log", "லாக்"],
  HCF: ["highest common factor", "மீப்பெரு பொது வகுத்தி"],
  LCM: ["least common multiple", "மீச்சிறு பொது மடங்கு"],
  deg: ["degree of", "படி"],
};
const letters = [
  "ay bee see dee ee ef gee aitch eye jay kay el em en oh pee cue ar ess tee you vee double-you ex why zed",
  "ஏ பி சி டி ஈ எஃப் ஜி எச் ஐ ஜே கே எல் எம் என் ஓ பி கியூ ஆர் எஸ் டி யூ வி டபிள்யூ எக்ஸ் ஒய் இசட்",
].map((s) => s.split(" "));
const units = {
  cm: ["centimetres", "சென்டிமீட்டர்"],
  mm: ["millimetres", "மில்லிமீட்டர்"],
  km: ["kilometres", "கிலோமீட்டர்"],
  m: ["metres", "மீட்டர்"],
  kg: ["kilograms", "கிலோகிராம்"],
  g: ["grams", "கிராம்"],
  mL: ["millilitres", "மில்லிலிட்டர்"],
  L: ["litres", "லிட்டர்"],
  min: ["minutes", "நிமிடங்கள்"],
  s: ["seconds", "வினாடிகள்"],
};
const powers = "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁽⁾ⁿᵐᵏˣʸᵃᵇ";
const subs = "₀₁₂₃₄₅₆₇₈₉₊₋₍₎ₙᵢₖₘₓ";
const convert = (s, alphabet, base) =>
  Array.from(s, (c) => base[alphabet.indexOf(c)]).join("");
const commands = {
  times: "×",
  cdot: "×",
  div: "÷",
  pm: "±",
  mp: "∓",
  pi: "π",
  theta: "θ",
  Delta: "Δ",
  sum: "Σ",
  sqrt: "√",
  le: "≤",
  leq: "≤",
  ge: "≥",
  geq: "≥",
  ne: "≠",
  neq: "≠",
  approx: "≈",
  angle: "∠",
  parallel: "∥",
  perp: "⊥",
  cup: "∪",
  cap: "∩",
  subseteq: "⊆",
  emptyset: "∅",
  in: "∈",
  circ: "°",
  sin: "sin",
  cos: "cos",
  tan: "tan",
  left: "",
  right: "",
};
function notation(text) {
  let s = text
    .replace(/\\(?:mathrm|text)\{([^{}]+)\}/g, "$1")
    .replace(/\\(?:,|;|!)/g, " ")
    .replace(/\\(?:begin|end)\{(?:equation|align)\}/g, " ")
    .replace(/\*\*/g, "^")
    .replace(/\\sqrt\[3\]/g, "∛")
    .replace(/\\(?:d?frac)\{([^{}]+)\}\{([^{}]+)\}/g, "($1)/($2)")
    .replace(/\\([A-Za-z]+)/g, (all, k) =>
      Object.hasOwn(commands, k) ? commands[k] + " " : all,
    )
    .replace(/\\[()[\]]|\$/g, "")
    .replace(/\^\s*°/g, "°")
    .replace(/[−–]/g, "-")
    .replace(/[⋅·*]/g, "×")
    .replace(/⁄/g, "/")
    .replace(/>=/g, "≥")
    .replace(/<=/g, "≤")
    .replace(/!=/g, "≠")
    .replace(/(?<=\d)\s+[xX]\s+(?=\d)/g, " × ")
    .replace(/(?<=\d)[xX](?=\d)/g, "×")
    .replace(/([a-zA-Z])'(?=\s|$|[=)])/g, "$1′")
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁽⁾ⁿᵐᵏˣʸᵃᵇ]+/gu, (v) => {
      const x = convert(v, powers, "0123456789+-()nmkxyab");
      return "^" + (x.length > 1 && !/^\d+$/.test(x) ? "(" + x + ")" : x);
    })
    .replace(
      /[₀₁₂₃₄₅₆₇₈₉₊₋₍₎ₙᵢₖₘₓ]+/gu,
      (v) => "_" + convert(v, subs, "0123456789+-()nikmx"),
    )
    .replace(/[\[{]/g, "(")
    .replace(/[\]}]/g, ")")
    .replace(/([_^])\s*\(\s*([\da-z]+)\s*\)/gi, "$1$2");
  return s;
}
const trigger =
  /\b\d+[a-z]{2,3}\b|\b[A-Za-z]\s*[-+]\s*[A-Za-z]\b|[⁺⁻ˣʸᵃᵇᵏᵢₖₘₓ]|[|]|\b[A-Za-z]_[0-9]|\b[A-Za-z]-\d|[=+×÷/²³⁰¹⁴-⁹ⁿᵐ₀-₉ₙ^√∛∠∥⊥∼≅ΣΔπθ∪∩∈∉⊆⊂△∅±∓≈<>≤≥≠∞∝→°′″%½¼¾₹−*]|\\[a-z]+|\b(?:sin|cos|tan|cot|sec|cosec)\s*\d|\b\d+\s*x\s*\d|\b\d+[a-z]\b|\b[a-z]\s*[-:]\s*[a-z]\b|\d\s*[-:]\s*\d|\b[a-z]\s*\([^)]*\)|\b\d+\s*\(\s*[a-z0-9]\b|\b\d+\s*(?:cm|mm|kg|km|mL)\b/i;
const isNum = (s) => /^\d/.test(s);
const isVar = (s) => /^[a-z]$/i.test(s);
const functions = /^(?:sin|cos|tan|cot|sec|cosec|log|deg|HCF|LCM)$/;
function expand(part, lang) {
  if (!trigger.test(part)) return part;
  const ta = lang === "ta",
    idx = Number(ta),
    say = (a, b) => (ta ? b : a);
  const s = notation(part).replace(
    /(sin|cos|tan|cot|sec|cosec)(?=[a-z]\b)/g,
    "$1 ",
  );
  const tokens =
    s.match(
      /\d{1,3}(?:,\d{2})*,\d{3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?|[a-zA-Z]+|[\p{Script=Tamil}]+|[^\s]/gu,
    ) || [];
  const out = [];
  let prev = "",
    end = false,
    afterPower = false,
    absolute = false;
  for (let i = 0; i < tokens.length; i++) {
    const v = tokens[i],
      n = tokens[i + 1] || "",
      nn = tokens[i + 2] || "";
    let word = v,
      start = false,
      finish = false;
    const local = (x) => Object.hasOwn(symbols, x) || isNum(x) || x === "|";
    const unit =
      Object.hasOwn(units, v) &&
      ((isNum(prev) && (!isVar(v) || !/[=+^]/.test(n))) ||
        (!isVar(v) && n === "^"));
    const fn =
      n === "(" &&
      (/^[fnP]$/.test(v) || (/^[ghpqr]$/.test(v) && /^[ax]$/.test(nn)));
    const variable =
      isVar(v) &&
      (local(prev) ||
        local(n) ||
        (prev === "," && n === ")") ||
        (!prev && !n)) &&
      !(v === "a" && isNum(n) && !local(prev));
    // Only split short algebraic products in mathematical context.
    const product =
      /^(?:[a-z]{2}|[abcxyzpqrklmnhstuvw]{3}|[abcxyz]{4})$/.test(v) &&
      !/^(?:of|to|if|is|in|or|by|on|at|as|an|be|my|am|do|go|we|it|so|up|no|us|sum|and|why|how|has|sat|sun|day|max|min|was|new|can|two|six|try|put|say|way|for|any|all|per|let|now|run|ask|out|not|the|one|ten|add|are|you|use|but|its|get|see|our|set|end|cm|mm|km|kg)$/.test(
        v,
      ) &&
      (local(prev) || local(n));
    if (v === "-" && prev === "n" && n === "digit") word = " ";
    else if (v === "^" && isVar(n) && ["-", "+"].includes(nn)) {
      word =
        symbols[v][idx] +
        " " +
        letters[idx][n.toLowerCase().charCodeAt(0) - 97] +
        ",";
      i++;
      finish = true;
    } else if (v === "…" || v === "•") {
      word = v === "…" ? say("and so on", "இவ்வாறு தொடரும்") : ",";
    } else if (unit) {
      word = units[v][idx];
      if (!ta && prev === "1") word = word.replace(/s$/, "");
      if (n === "^" && /^[23]$/.test(nn)) {
        word =
          (nn === "2" ? say("square", "சதுர") : say("cubic", "கன")) +
          " " +
          word;
        i += 2;
      }
    } else if (v === "^" && /^[23]$/.test(n)) {
      word = n === "2" ? say("squared", "வர்க்கம்") : say("cubed", "கனம்");
      i++;
      finish = true;
    } else if (v === "-" && !end && (!prev || /^[=(+×÷/^]$/.test(prev)))
      word = say("negative", "எதிர்மறை");
    else if (
      v === "-" &&
      !local(prev) &&
      !local(n) &&
      !isVar(prev) &&
      !isVar(n)
    )
      word = "-";
    else if (v === ":" && !(isVar(prev) || isNum(prev) || prev === ")"))
      word = ":";
    else if ((v === "′" || v === "″") && isNum(prev))
      word = v === "′" ? say("minutes", "நிமிடம்") : say("seconds", "வினாடி");
    else if (v === "△" && /^[A-Z]{3}$/.test(n))
      word = say("triangle", "முக்கோணம்");
    else if (v === "|") {
      word = absolute
        ? say("end absolute value", "தனிமதிப்பு முடிவு")
        : say("absolute value of", "தனிமதிப்பு");
      finish = absolute;
      absolute = !absolute;
    } else if (Object.hasOwn(symbols, v)) {
      word = symbols[v][idx];
      start = /^[πθ√∛Σ(]$/.test(v) || functions.test(v);
      finish = /^[πθ)′″°%]$/.test(v);
      if (v === "(" && functions.test(prev)) start = false;
    } else if (isNum(v)) {
      if (!ta && v.includes("."))
        word =
          v.split(".")[0] +
          " point " +
          v
            .split(".")[1]
            .split("")
            .map(
              (d) =>
                "zero one two three four five six seven eight nine".split(" ")[
                  d
                ],
            )
            .join(" ");
      start = finish = true;
    } else if (
      variable ||
      product ||
      /^[A-Z]{2,5}$/.test(v) ||
      (/^(?:[A-Z][a-z]|[a-z][A-Z])$/.test(v) &&
        !/^If|^To|^At|^In|^We|^On|^Or|^As|^Is|^By|^An|^It/.test(v) &&
        (local(prev) || local(n)))
    ) {
      const chars = Array.from(
        v,
        (c) => letters[idx][c.toLowerCase().charCodeAt(0) - 97],
      );
      word = chars.join(
        product || /^[a-z][A-Z]|^[A-Z][a-z]$/.test(v)
          ? " " + symbols["×"][idx] + " "
          : " ",
      );
      if (fn) word += " " + say("of", "இன்");
      start = true;
      finish = !fn;
    }
    if (start && end && !afterPower && !(isNum(v) && isNum(prev)))
      out.push(symbols["×"][idx]);
    out.push(word);
    end = finish;
    afterPower = v === "^" && i > 0 && functions.test(tokens[i - 2]);
    prev = v;
  }
  return out
    .join(" ")
    .replace(/\s+([.,!?;:])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}
// GeoGebra separates coordinates with commas, even when there are no
// spaces. Read the call before the generic maths and digit-grouping passes.
function zoomInSpeech(call, round, square) {
  const args = (round ?? square).split(",").map((arg) => arg.trim());
  if (!args.every((arg) => /^[+−–-]?\s*(?:\d+(?:\.\d+)?|\.\d+)$/.test(arg)))
    return call;
  const values = args.map((arg) =>
    arg
      .replace(/^[−–-]\s*/, "minus ")
      .replace(/^\+\s*/, "plus ")
      .replace(/(?<!\d)\./, "0.")
      .replace(/\.(\d+)$/, (_, digits) => " point " + [...digits].join(" ")),
  );
  return "Zoom in of " + values.join(", ");
}

export function maths(text, lang) {
  if (lang === "en")
    text = text.replace(
      /\bZoomIn\s*(?:\(([^()]*)\)|\[([^\[\]]*)\])/gi,
      zoomInSpeech,
    );
  if (!trigger.test(text)) return text;
  const saved =
    /(\b\d+(?:st|nd|rd|th)\b|\b\d+[A-Z]\b(?!\s*[-+=×÷/(²³])|\b\d{1,2}:\d{2}(?::\d{2})?(?:am|pm)?\b|\b\d{1,4}[-/]\d{1,2}[-/]\d{2,4}\b|\b[A-Z]{2,}-\d+\b|\b\w+_\d{2,}\b|\b[a-zA-Z]{2,}-[a-zA-Z]{2,}\b|https?:\/\/\S+)/g;
  return text
    .split(saved)
    .map((x, i) => (i % 2 ? x : expand(x, lang)))
    .join(" ")
    .replace(/\s+/g, " ")
    .replace(/ +([.,!?;:])/g, "$1")
    .trim();
}
