import { fetchWithProgress } from "./engine/tamil-loader.js";

const base = self.location.origin + "/engine/";
let session, config, phonemizer, ort;
let sentences = [];

async function load() {
  self.postMessage({ progress: "Loading Tamil pronunciation data" });
  const { default: create } = await import(
    /* @vite-ignore */ base + "piper.mjs"
  );
  phonemizer = await create({
    locateFile: (name) => base + name,
    print: (line) => {
      const item = JSON.parse(line);
      if (item.phonemes?.length) sentences.push(item.phonemes);
    },
    printErr: (msg) => console.warn(msg),
    noInitialRun: true,
  });
  const module = await import(/* @vite-ignore */ base + "ort.min.mjs");
  ort = module.default || module;
  ort.env.wasm.wasmPaths = base;
  ort.env.wasm.numThreads = 1;
  config = JSON.parse(
    new TextDecoder().decode(
      await fetchWithProgress("ta.json", "Tamil configuration"),
    ),
  );
  const data = await fetchWithProgress("ta.onnx", "Tamil voice", (p) =>
    self.postMessage({
      progress:
        "Loading Tamil voice · " + Math.floor((p.loaded * 100) / p.total) + "%",
    }),
  );
  session = await ort.InferenceSession.create(data, {
    executionProviders: ["wasm"],
  });
}

async function synthesize(phones) {
  const map = config.phoneme_id_map;
  const ids = [...map["^"], ...map["_"]];
  for (const phone of phones) {
    if (map[phone]) ids.push(...map[phone], ...map["_"]);
  }
  if (ids.length <= 2) throw Error("No pronounceable Tamil text.");
  ids.push(...map["$"]);
  const { noise_scale, length_scale, noise_w } = config.inference;
  const result = await session.run({
    input: new ort.Tensor("int64", BigInt64Array.from(ids, BigInt), [
      1,
      ids.length,
    ]),
    input_lengths: new ort.Tensor(
      "int64",
      BigInt64Array.of(BigInt(ids.length)),
      [1],
    ),
    scales: new ort.Tensor(
      "float32",
      Float32Array.of(noise_scale, length_scale, noise_w),
      [3],
    ),
  });
  const pcm = result[session.outputNames[0]].data.slice();
  let peak = 0.01;
  for (const x of pcm) peak = Math.max(peak, Math.abs(x));
  const gain = Math.min(6, 0.88 / peak);
  for (let i = 0; i < pcm.length; i++) pcm[i] *= gain;
  return pcm;
}

self.onmessage = async ({ data }) => {
  try {
    if (!session) await load();
    self.postMessage({ progress: data.status });
    const clips = [];
    for (const part of data.text.match(/.{1,165}(?:\s|$)|\S+/gu) || []) {
      sentences = [];
      const code = phonemizer.callMain([
        "-l",
        config.espeak.voice,
        "--input",
        JSON.stringify([{ text: part.trim() }]),
        "--espeak_data",
        "/espeak-ng-data",
        "--allow_missing_phonemes",
      ]);
      if (code || !sentences.length)
        throw Error("Check the text in this Tamil segment.");
      for (const phones of sentences) clips.push(await synthesize(phones));
    }
    self.postMessage(
      { clips, rate: config.audio.sample_rate },
      clips.map((x) => x.buffer),
    );
  } catch (err) {
    self.postMessage({
      error: err.message || String(err),
      loadFailed: !session,
    });
  }
};
