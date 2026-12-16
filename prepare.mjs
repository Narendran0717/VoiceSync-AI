import fs from "node:fs";
import { createHash } from "node:crypto";
const revision = "c469236dbc5f68287fa2fbf175b66de3b80123af";
const model =
  "https://huggingface.co/vlapky/pocket-tts-onnx/resolve/" +
  revision +
  "/onnx/english_2026-04/";
const digest = (data) => createHash("sha256").update(data).digest("hex");
const tamilModel =
  "https://huggingface.co/Jeyaram-K/piper-tamil-voices/resolve/693e350f3d9de5ef4053a37629cf32a35cbaca37/ta_IN-ValluvarNeural-medium/ta_IN-ValluvarNeural-medium.onnx";

// The hosted builder provides Node but may not have curl. A previous release
// can supply the exact same hash-addressed parts if the upstream is offline.
async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(240000) });
  if (!response.ok)
    throw Error("Model download failed with HTTP " + response.status);
  return Buffer.from(await response.arrayBuffer());
}
async function fetchWeight(name, hash) {
  try {
    const bytes = await download(
      name === "ta.onnx"
        ? tamilModel
        : name === "ta.json"
          ? tamilModel + ".json"
          : model + name,
    );
    if (digest(bytes) !== hash) throw Error("Checksum mismatch for " + name);
    return bytes;
  } catch (err) {
    console.warn(
      "Trying verified release parts for",
      name,
      err.message,
      err.cause?.code || "",
    );
    const chunks = [];
    for (let i = 0; i < 10; i++) {
      const chunk = await download(
        "https://voicesync-studio-ari.azuretang8192.chatgpt.site/models/" +
          hash +
          "-" +
          i +
          ".bin",
      );
      chunks.push(chunk);
      if (chunk.length < 12000000) break;
    }
    const bytes = Buffer.concat(chunks);
    if (digest(bytes) !== hash)
      throw Error("Invalid release parts for " + name);
    return bytes;
  }
}
for (const d of ["public/engine", "public/models", ".weights", "engine"])
  fs.mkdirSync(d, { recursive: true });
const ort = "node_modules/onnxruntime-web/dist/";
for (const f of [
  "ort.wasm.min.mjs",
  "ort-wasm-simd-threaded.mjs",
  "ort-wasm-simd-threaded.wasm",
])
  fs.copyFileSync(
    ort + f,
    "public/engine/" + f.replace("ort.wasm.min", "ort.min"),
  );
fs.cpSync("node_modules/pocket-tts-js/src", "engine", { recursive: true });
const piper = "node_modules/@diffusionstudio/piper-wasm/build/piper_phonemize";
for (const ext of [".data", ".wasm"]) {
  fs.copyFileSync(piper + ext, "public/engine/piper_phonemize" + ext);
}
fs.writeFileSync(
  "public/engine/piper.mjs",
  fs.readFileSync(piper + ".js", "utf8") +
    "\nexport default createPiperPhonemize;\n",
);
const manifest = {};
for (const line of fs
  .readFileSync("weights.sha256", "utf8")
  .trim()
  .split(/\r?\n/)) {
  const [hash, name] = line.split(/ +/),
    file = ".weights/" + name;
  if (!fs.existsSync(file))
    fs.writeFileSync(file, await fetchWeight(name, hash));
  const data = fs.readFileSync(file);
  if (digest(data) !== hash) throw Error("Invalid model: " + name);
  const parts = [];
  for (let i = 0; i < data.length; i += 12000000) {
    const path = "/models/" + hash + "-" + parts.length + ".bin";
    fs.writeFileSync("public" + path, data.subarray(i, i + 12000000));
    parts.push(path);
  }
  manifest[name] = { hash, parts, size: data.length };
}
fs.writeFileSync(
  "engine/assets.js",
  "export default " + JSON.stringify(manifest),
);
const path = "engine/worker.js";
const sharedLoader = fs.readFileSync("loader.js", "utf8");
fs.writeFileSync(
  "engine/tamil-loader.js",
  sharedLoader +
    `
async function openCache() {
  try { return await caches.open("voicesync-tamil-v1"); } catch { return null; }
}
export { fetchWithProgress };
`,
);
let src = fs.readFileSync(path, "utf8");
// Give the English decoder enough context to finish final consonants.
// A single frame after its early stop prediction can end mid-word.
// Use more flow refinement and less random variation between cues.
for (const [from, to] of [
  ["const LSD_STEPS = 1;", "const LSD_STEPS = 3;"],
  ["const TEMPERATURE = 0.7;", "const TEMPERATURE = 0.5;"],
  ["eosStep + framesAfterEos", "eosStep + Math.max(5, framesAfterEos)"],
]) {
  if (!src.includes(from))
    throw Error("Check PocketTTS worker compatibility: " + from);
  src = src.replace(from, to);
}
src =
  src.slice(0, src.indexOf("async function fetchWithProgress")) +
  sharedLoader +
  src.slice(src.indexOf("async function loadOrt"));
src = src.replace(
  "if (chunkEnded && isGenerating",
  'if(!chunkEnded) throw Error("Speech stopped early. Split this sentence and retry."); if (chunkEnded && isGenerating',
);
// Generation returns whole sentences. Decode in normal-size batches from
// the start, avoiding an extra short first invocation of the audio decoder.
src = src
  .replace("const firstChunkFrames = 3;", "const firstChunkFrames = 12;")
  .replace(
    "let mimiState = initStateFromManifest(bundleMetadata.mimi_state_manifest);",
    "let mimiState;",
  )
  .replace("step % 4 === 0", "step % 8 === 0");
fs.writeFileSync(path, src);
for (const f of [
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
])
  fs.copyFileSync("node_modules/" + f, "public/engine/" + f.split("/").pop());
