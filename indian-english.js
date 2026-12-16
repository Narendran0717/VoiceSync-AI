import words from "number-to-words";

// Align groups from the right, converting only small groups to JS numbers.
// A crore spans seven digits. Larger values use multiples of a crore.
function cardinal(digits) {
  const parts = [];
  const add = (value, unit) => {
    if (value) parts.push(words.toWords(value) + unit);
  };
  for (let end = digits.length % 7 || 7; end <= digits.length; end += 7) {
    const n = Number(digits.slice(Math.max(0, end - 7), end));
    if (parts.length) parts.push("crore");
    add(Math.floor(n / 100000), " lakh");
    add(Math.floor(n / 1000) % 100, " thousand");
    add(Math.floor(n / 100) % 10, n % 100 ? " hundred and" : " hundred");
    add(n % 100, "");
  }
  return parts.join(" ") || "zero";
}

const integer = /^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})$/;
const month =
  /(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)/i;
const operand =
  /(?:\b\d+(?:,\d+)*(?:\.\d+)?[a-z]?|\b[a-z]\b|\b[a-z_]\w*\([^()]*\)|\([^()]*\))[²³]?/i;
const operator = /(?:[+×*/÷−^]|-(?=\s*\d)|x(?=\s*\d))/i;
const expression = String.raw`(?:${operand.source}\s*=\s*)?${operand.source}(?:\s*${operator.source}\s*${operand.source})+(?:\s*=\s*${operand.source})?`;
// Keep structured tokens out of both number and operator substitutions.
// A simple spoken assignment like "N = 70,05,380" still has a whole RHS.
const protectedText = new RegExp(
  "(" +
    [
      String.raw`\b\d{1,2}\s+${month.source}\.?(?:,?\s+\d{4})?\b`,
      String.raw`\b${month.source}\.?\s+\d{1,2}(?:,?\s+\d{4})?\b`,
      String.raw`\b(?:id|pin|code|isbn|ref|serial|roll\s+no)\b[\s:#.-]*\d+(?:[-/.,]\d+)*`,
      String.raw`#\d+`,
      String.raw`\b\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d+)?(?:am|pm)?\b`,
      String.raw`\b\d+(?:[/.\-]\d+){2,}\b`,
      expression,
      String.raw`(?:\b\d+(?:,\d+)*)?\.\d+(?:e[+-]?\d+)?\b`,
      String.raw`\b\w+(?:[-./]\w+)+\b`,
      String.raw`=?\b[a-z_]\w*\([^()]*\)`,
      String.raw`\b\w+=\S+|[+-]\d+(?:,\d+)*|\w+[²³]`,
    ].join("|") +
    ")",
  "giu",
);

const comparable = (s) =>
  s
    .toLowerCase()
    .replace(/[\s-]+/g, " ")
    .trim();
const attached = /[\p{L}\p{N}_]/u;
function followingGloss(after, label) {
  if (!/^\s/.test(after)) return false;
  const words = comparable(after);
  if (!words.startsWith(label)) return false;
  return /^(?:$|[.,!?;:]|\s(?!hundred|thousand|lakh|crore))/.test(
    words.slice(label.length),
  );
}

function expand(s) {
  // A complete comma run is a candidate or is left intact. A punctuation
  // comma followed by whitespace stays outside the match.
  return s.replace(
    /\((\d+(?:,\d+)*)\)|(\d+(?:,\d+)*)(?:\s*\(([a-z -]+)\))?/giu,
    (match, reverse, numeral, gloss, offset) => {
      const token = reverse || numeral;
      if (
        !reverse &&
        (attached.test(s[offset - 1] || "") ||
          attached.test(s[offset + token.length] || ""))
      )
        return match;
      if (!integer.test(token) || /^0\d/.test(token)) return match;
      const value = cardinal(token.replaceAll(",", ""));
      const label = comparable(value);
      if (gloss && comparable(gloss) === label) return value;
      if (gloss) return value + match.slice(token.length);
      // Only adjacent words qualify. A comma, a new sentence or a
      // "Read it:" instruction signals an intentional repetition.
      // Inspect only the neighboring phrase, even in long lists of digits.
      const before = s.slice(Math.max(0, offset - label.length - 2), offset);
      if (
        (reverse || /\s$/.test(before)) &&
        (" " + comparable(before)).endsWith(" " + label)
      )
        return "";
      if (reverse) return "(" + value + ")";
      const end = offset + match.length;
      if (followingGloss(s.slice(end, end + label.length + 12), label))
        return "";
      return value;
    },
  );
}

export function normalizeIndianEnglishNumbers(text, format = (s) => s) {
  return text
    .split(protectedText)
    .map((part, i) => {
      if (i % 2) return part;
      return format(expand(part));
    })
    .join("")
    .replace(/\s+/g, " ")
    .replace(/ +(?=[.,!?;:]|$)/g, "")
    .trim();
}
