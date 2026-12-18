# VoiceSync AI
### Browser-based voice cloning and synchronisation for educational video

**College software project • Private development release • 15 December 2026**

## Abstract

VoiceSync AI creates an English narration track from a consented reference and a written lesson. A local model generates speech. The browser analyses educational slides, provides an editable timing proposal and produces an MP4 with replacement audio. A ten-minute 1920 × 1080 test preserved all 14,937 encoded video packets. A separate long-script test examined sequential generation. The prototype demonstrates technical feasibility. Further testing is required for human similarity, accent and classroom comprehension.

## Introduction and problem

A teacher may have a completed animation but need to revise the spoken explanation. Recording an entire lesson again, manually moving many audio clips and re-encoding slides can waste time or reduce clarity. A local AI program also becomes difficult to share when every colleague has to install its dependencies.

## Objectives

Provide one private link, keep recordings on the visitor's device, avoid recurring speech API charges, read common mathematics accurately, align narration to existing visuals and preserve video quality. Give the teacher control over uncertain timings and a downloadable result.

## Existing and proposed systems

The supplied desktop implementation combined a React client with FastAPI, Chatterbox Turbo, PyTorch, FFmpeg, Whisper and Tesseract. It required a running machine for its backend. This browser implementation retains the concepts of staged generation, evidence scoring, manual review and synthetic fixtures. It replaces server processing with a static client, quantized inference worker and browser media APIs. It does not carry over the desktop speech recognizer.

## Hardware and software

Target equipment is an Intel Core i5 or AMD Ryzen 5 class computer, 8 GB RAM where practical and 16 GB recommended. These are design goals. Actual hardware requirements depend on script length, codecs and competing programs. Visitors need a current desktop browser, WebAssembly SIMD, workers, secure storage and compatible media decoding. An integrated GPU can help browser video encoding. Inference uses the CPU. Developers additionally need Node, npm, curl and a local HTTP server. The verification suite uses Playwright, Python, PyAV, NumPy, Pillow and FFmpeg with Flite.

## System architecture and modules

| Module | Responsibility |
|---|---|
| studio.jsx and style.css | Project state, consent, controls, playback, timeline and validation |
| prepare.mjs and loader.js | Reproducible model staging, SHA-256 checks, cache and real download progress |
| voice.js | Mono conversion, worker lifecycle, conditioning and sequential inference |
| core.js | Pronunciation, clock parsing, matching, time scaling, mixing and WAV output |
| media.js and captions.js | Media probing, MP4 timed text, audio activity, OCR, encoding and remux |
| tests | Synthetic inputs, algorithm checks, browser workflows and stream comparisons |

### Data flow

```mermaid
flowchart TD
 A["Static host"] --> B["Browser assets and model cache"]
 B --> C["Inference worker"]
 D["Consented voice"] --> E["Mono reference"]
 E --> C
 F["Lesson script"] --> G["Spoken sentences"]
 G --> C
 C --> H["Speech segments"]
 I["Source video"] --> J["Slides, activity and captions"]
 H --> K["Reviewed timeline"]
 J --> K
 K --> L["Timed PCM and AAC"]
 I --> M["Video packet copy or transcode"]
 L --> N["MP4 preview and download"]
 M --> N
```

### Use cases

```mermaid
flowchart TD
 A["Teacher"] --> B["Confirm permission"]
 B --> C["Generate and check narration"]
 C --> D["Regenerate a sentence"]
 D --> C
 C --> E["Select sync mode"]
 E --> F["Review estimates and adjust timing"]
 F --> G["Export and verify"]
 G --> H["Download or reset"]
 I["Site owner"] --> J["Manage private access"]
```

## Model and voice cloning algorithm

Pocket TTS conditions an English speech generator on a short reference without training a new model for the user. The build uses five quantized ONNX graphs for the Mimi encoder and decoder, text conditioning, flow language model and flow generation. The tokenizer, metadata and beginning-of-sequence array complete the English set.

1. Decode to mono at 24 kHz. Measure the peak, clipping and energy in 20 ms windows. Select a high-activity excerpt up to ten seconds, trim quiet edges and apply bounded gain. This heuristic cannot distinguish all speech from music or noise.
2. Expand expressions such as HCF, LCM, arithmetic and decimal digits. Split sentences and paragraphs and keep explicit timestamps. The teacher can inspect and edit the normalized text.
3. Encode the reference once in a worker. For each sentence, pass the speaker conditioning and text to the model, decode acoustic latents to PCM and reject an incomplete or empty synthesis. Apply short boundary fades and preset pacing.
4. Present sentence and whole-script playback. A sentence retry replaces the corresponding samples. The timeline must be reviewed again after changes.

## Synchronisation algorithm

Fit mode assigns each sentence its measured speech duration, distributing spare time between sentences with additional paragraph weight. If necessary it removes pauses and applies a bounded speed increase. Waveform-similarity overlap-add finds a nearby matching waveform in each analysis interval and crossfades overlaps. This avoids the large pitch changes caused by simple resampling. Durations requiring more than 1.18× acceleration are rejected.

Automatic mode samples frames every half-second, compares downscaled intensity values, detects audio onsets and optionally reads a frame per detected slide. It accepts SRT, WebVTT and conventional unfragmented MP4 tx3g text tracks. It compares normalized word sets using twice the shared word count divided by the sum of set sizes, penalizing time displacement. It falls back to nearby cuts, activity or estimated timings. Matching proceeds in order and reserves remaining speech time. Dense animations, repeated slides and poor OCR can mislead the algorithm.

Manual mode supports numeric seconds, dragging, edge resizing, a seekable playhead and timestamped input. Checks reject overlap, invalid boundaries and excessive acceleration. Review is required because the system cannot prove semantic agreement.

## Video processing and implementation

A BlobSource reads the source by range. Original forwards compressed video packets and decoder configuration without touching pixels. Balanced targets 3.8 Mbit/s at source dimensions. Compressed targets 1.35 Mbit/s and limits height to 720 pixels. Both transcodes require H.264 encoding support. New mono AAC targets 64 kbit/s. A stalled software encoder retries once at 48 kbit/s. The final packet's presentation duration is bounded to avoid padding extending playback. The muxer receives no source audio. Four-MiB output chunks allow header patching without holding the complete result as a JavaScript byte array. The application reopens the result and checks track count, codec, dimensions and timing before download.

## Testing methodology and results

The test fixtures combine two classroom slides, synthetic Flite speakers, silent video and video with a known 440 Hz source tone. Separate controlled replacement tests use 330 Hz to distinguish new audio. Encoded packet hashes and duration checks supplement browser playback. All 18 algorithm tests passed. All three export modes produced playable test MP4s. The ten-minute dashboard trial placed five generated lines at specified times. The near-1 GB trial reached playback near the end after export. See TEST_RESULTS.md for test boundaries and failures observed during development.

## Advantages and limitations

No dedicated inference server is required. The source laptop can be off. Local media handling reduces exposure. Original avoids visual reconstruction and generation history is absent. Tradeoffs include the initial download, variable CPU performance, storage and memory pressure, browser codec differences and uncertain speech identity. A consent checkbox cannot verify rights. Use only authorized recordings and identify the synthetic voice in distributed material.

## Future enhancements

Evaluate authorized Indian English samples with blinded listeners. Measure mathematical word error rate, timing error relative to teacher annotations, memory peaks and generation time on office laptops. Investigate offline speech recognition, WebGPU compatibility and recovery of unfinished work with explicit opt-in. Expand subtitle support and evaluate OCR on handwritten slides.

## Conclusion

The browser can synthesize reference-conditioned narration and export a long educational video without changing the encoded picture stream. The practical next evaluation is a continuous ten-minute spoken lesson assessed by teachers for accuracy, clarity and timing.

## References

- [Kyutai Pocket TTS](https://huggingface.co/kyutai/pocket-tts) and [quantized English export](https://huggingface.co/vlapky/pocket-tts-onnx)
- [ONNX Runtime Web environment options](https://onnxruntime.ai/docs/tutorials/web/env-flags-and-session-options.html)
- [Mediabunny media writing guide](https://mediabunny.dev/guide/writing-media-files) and [WebCodecs](https://www.w3.org/TR/webcodecs/)
- [Tesseract.js](https://github.com/naptha/tesseract.js)
- [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/) and [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
