import { maths } from "./maths.js";
export function languageFor(text, choice = "auto") {
  if (choice !== "auto") return choice;
  return /\p{Script=Tamil}/u.test(text) ? "ta" : "en";
}

const small =
  "பூஜ்ஜியம் ஒன்று இரண்டு மூன்று நான்கு ஐந்து ஆறு ஏழு எட்டு ஒன்பது பத்து பதினொன்று பன்னிரண்டு பதின்மூன்று பதினான்கு பதினைந்து பதினாறு பதினேழு பதினெட்டு பத்தொன்பது".split(
    " ",
  );
const tens = "இருபது முப்பது நாற்பது ஐம்பது அறுபது எழுபது எண்பது தொண்ணூறு".split(
  " ",
);
const hundreds =
  "நூறு இருநூறு முந்நூறு நானூறு ஐந்நூறு அறுநூறு எழுநூறு எண்ணூறு தொள்ளாயிரம்".split(
    " ",
  );
function number(n) {
  if (n < 20) return small[n];
  if (n < 1000) {
    const unit = n < 100 ? 10 : 100;
    const head =
      n < 100
        ? tens[Math.floor(n / 10) - 2]
        : hundreds[Math.floor(n / 100) - 1];
    if (!(n % unit)) return head;
    if (n >= 900) return "தொள்ளாயிரத்து " + number(n % unit);
    return (
      head.slice(0, -2) +
      (head.endsWith("து") ? "த்து " : "ற்று ") +
      number(n % unit)
    );
  }
  for (const [base, final, link] of [
    [10000000, "கோடி", "கோடியே"],
    [100000, "லட்சம்", "லட்சத்து"],
    [1000, "ஆயிரம்", "ஆயிரத்து"],
  ]) {
    if (n < base) continue;
    const count = Math.floor(n / base);
    const prefix =
      count === 1 ? (base === 1000 ? "" : "ஒரு ") : number(count) + " ";
    return prefix + (n % base ? link + " " + number(n % base) : final);
  }
}
const symbols = {
  "+": "கூட்டல்",
  "−": "கழித்தல்",
  "-": "கழித்தல்",
  "×": "பெருக்கல்",
  "*": "பெருக்கல்",
  "÷": "வகுத்தல்",
  "/": "வகுத்தல்",
  "=": "சமம்",
  "%": "சதவீதம்",
  "²": "வர்க்கம்",
  "³": "கனம்",
  "√": "வர்க்கமூலம்",
  "<": "சிறியது",
  ">": "பெரியது",
  "^": "அடுக்கு",
  π: "பை",
  "≤": "சிறியது அல்லது சமம்",
  "≥": "பெரியது அல்லது சமம்",
  "≠": "சமமில்லை",
  "±": "கூட்டல் அல்லது கழித்தல்",
  "∞": "முடிவிலி",
  "&": "மற்றும்",
};
const digits = (s) => Array.from(s, (d) => small[Number(d)]).join(" ");
export function tamilSpoken(text) {
  return maths(
    text
      .normalize("NFC")
      .replace(/[௦-௯]/gu, (d) => String(d.charCodeAt(0) - 0x0be6)),
    "ta",
  )
    .replace(/(?<=\d),(?=\d{2,3}(?:,|\b))/g, "")
    .replace(/(?<=\d)\s*x(?=\s*\d)/gi, " × ")
    .replace(/(^|[\s=(])-(?=\s*\d)/g, "$1எதிர்மறை ")
    .replace(
      /[+−×*÷/=²³%√<>^π≤≥≠±∞&]|-(?=\s*\d)/gu,
      (x) => " " + symbols[x] + " ",
    )
    .replace(/\d+(?:\.\d+)?/g, (x) => {
      const [a, b] = x.split(".");
      const value =
        a.length > 14 || /^0\d/.test(a) ? digits(a) : number(Number(a));
      return " " + value + (b ? " புள்ளி " + digits(b) : "") + " ";
    })
    .replace(/\s+/g, " ")
    .replace(/ +([.,?!])/g, "$1")
    .trim();
}
