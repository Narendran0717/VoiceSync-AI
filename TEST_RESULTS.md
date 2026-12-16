# VoiceSync AI verification • 15 December 2026

Tested locally with Linux, Node 24.24.0, Chrome for Testing headless shell 151.0.7922.34, Python Playwright, synthetic Flite speech, FFmpeg and PyAV. Browser trials were conducted across development builds. The final 30-second and retry workflows used the production build. These are controlled fixtures, not human speech assessments.

| Test | Result | Observation |
|---|---|---|
| Supplied Python tests | PARTIALLY TESTED | 12 passed, 1 skipped out of 13 after installing missing dependencies. No previous neural model result assumed. |
| Browser algorithm suite | PASSED | 18 of 18 including duration, pitch, maths, captions, silence, overlap, long script, cancellation and late anchors. |
| Model loading and cache | PASSED | Verified 146,243,630 bytes across eight English assets. Second worker reported cache hits on all five ONNX graphs and tokenizer. |
| Reference-conditioned inference | PASSED | Two synthetic speakers and two prompts yielded four nonempty clips of 1.68, 2.24, 1.52 and 1.92 s. Estimated median voiced frequencies were 162/159 and 101/107 Hz. These differences support conditioning but cannot prove identity. |
| Long generation | PASSED | 110 numbered English arithmetic sentences, 1,210 whitespace-delimited words. 110 segments returned, 397.44 s before pauses. Repetitive stress input, no listening or automatic transcription check. |
| Consent, WAV and MP4 downloads | PASSED | Consent blocked generation until checked. The short workflow produced a WAV, new video, playable preview, successful download and reset. |
| Retry and correction | PASSED | Cancelled, retried, regenerated one sentence, regenerated the full script, selected Fit, zoomed and triggered an overlap warning through manual editing. |
| Scene detection and OCR | PARTIALLY TESTED | 7 cuts and 8 OCR cues in the 30 s slide loop. Also scanned 600 s without OCR. Repeated slides can align to a later occurrence. No semantic accuracy score. |
| Caption extraction | PASSED | Parsed two FFmpeg tx3g cues at 1 s and 4 s. Sidecar SRT and maths matching tested in code. |
| Automatic sync | PARTIALLY TESTED | Source activity and scene matching ran in Chrome. The teacher must check estimates. No speech-to-text engine. |
| Ten-minute dashboard | PASSED | 30 s synthetic reference, five timestamped generated sentences, 1920 × 1080 preview and download, 600.000 s. Activity at 0, 4, 300, 592 and 596 s. Video payload hash matched the source. Intentional silent intervals. |
| Original media matrix | PASSED | See table. Source tone 440 Hz or silence replaced by a 330 Hz test track. The ten-minute test above separately used cloned speech. |
| Balanced and Compressed | PASSED | On the 30 s slide test, 1920 × 1080 Balanced was 1,219,611 bytes and 1280 × 720 Compressed was 797,236 bytes. Original with the same test signal was 1,402,601 bytes. |
| Large media | PASSED | 30 s high-bitrate files of 98,652,655 / 295,946,205 / 493,240,196 / 986,471,569 bytes exported and sought to 29.5 s. Full download of the largest output not checked. |
| Privacy | PARTIALLY TESTED | Local page request monitor showed no media upload or outside inference. Reset removed file selections, previews and script. Browser or OS memory erasure is not measurable here. |
| Responsive widths | PASSED | No horizontal page overflow at 390, 1366, 1440, 1536 or 1920 CSS pixels on initial load. |
| Concurrent stress | FAILED | A Chrome target crashed while three separate inference runs shared the test environment. Retry workflow passed when serialized. Cause not isolated. |
| Private deployment | PASSED | Provider confirmed private publication. Anonymous request returned 401. |
| Hosted signed-in run, Edge, Windows, macOS, physical laptop performance, separate human users | NOT TESTED | No authenticated remote browser session or representative hardware panel. |
| Indian English, human similarity, continuous ten-minute spoken lesson | NOT TESTED | No authorized human reference supplied. A ten-minute timeline is distinct from ten minutes of uninterrupted speech. |

### Original stream checks

The checks hash concatenated encoded video payloads. They compare frame count, width, height and duration independently. AAC final packet timing was corrected and all four audio durations matched the video in the rerun.

| Seconds | Video packets | Matching SHA-256 |
|---|---:|---|
| 30 | 747 | dccff02eb244b47950bb20cc282667848881079b310660cd5b73acd46c2ca9d2 |
| 60, silent source | 1500 | 93abed70fb502b0bc8a98217a51ba59b56a5083ca21c42259d1ee41db53fec2f |
| 300 | 7468 | 48b3c45c0a37ced5d43e6f13f4aa106989cd84f48d22bd4ee231180a0837190a |
| 600 | 14937 | 07e64d34e3fa2ad0e898d6fb7919e360759bbbc0ce3ebb524f184dff3a7338ab |

### Reproduction

Use a disposable Linux test environment. Set CHROME to a compatible executable. Install Python Playwright, av, numpy, Pillow and FFmpeg with Flite and DejaVu Sans. Run bash tests/fixtures.sh, npm ci, npm test and npm run build. Serve dist on 127.0.0.1 port 5180 with Python's http.server. Run tests/workflow.py, tests/ten.py and tests/retry.py separately with Python. Output is under /tmp.

For module tests start npm run dev -- --host 127.0.0.1 --port 5174. Run tests/inference.py, tests/long.py, then tests/media.py 30 60 300 600 and tests/check.py 30 60 300 600. Use port 5175 for tests/large.py with explicit local video paths. Inputs for large tests were synthetic H.264 CBR slide loops with HRD filler. npm test covers pure logic without downloading model weights.

### Resolved issues

The initial AAC encoding padded playback by up to 37 ms. A separate encoding pass now sets a bounded final packet duration. The first file-backed output strategy hit quota near 1 GB. Browser-managed Blob chunks passed the rerun. A timing anchor near the last frame could exceed the video length. Matching now reserves the actual scaled duration of remaining speech. Local testing also exposed a test harness that released a download too early. The download was repeated and its complete video hash verified.

## Download regression • 15 December 2026

The old controls relied only on a download link pointing at the preview Blob URL. The link downloaded in an allowed sandbox, but no download event occurred when the iframe omitted allow-downloads in Chrome 151 and Edge 130. The original user's parent frame and browser settings are unknown. Playback alone does not verify download permission.

- PASSED • 21 Node tests, including 3 new cases for filenames, invalid Blobs, cancellation and disk errors.
- PASSED • Real file saves from a generated project in Chrome for Testing headless shell 151.0.7922.34 and Microsoft Edge 130.0.2849.80 in its original headless mode. Math lesson 01.mp4 and Math lesson 01.wav matched the preview data by SHA-256.
- PASSED • Both browsers downloaded from an allowed test iframe. Restricted test frames showed recovery information. The separate tab downloaded matching media when the host permitted independent popups.
- PARTIALLY TESTED • Native file writing was exercised using a test destination in browser storage. Headless tests do not operate the OS Save As dialog. Browser downloads use real browser download events, verified against bytes saved to temporary files.
- BLOCKED • Edge 159.0.4402.55 startup required a local socket that this restricted Linux runner denied. No results are claimed for the current Windows Edge build or the user's authenticated session.

Reproduce with npm run build, python tests/fixtures.py /tmp/media, then python tests/downloads.py and python tests/download_frames.py. Set CHROME and EDGE to executable paths. OLD_HEADLESS=1 is for legacy Edge 130 only. The tests use isolated synthetic media and local assets. No live account is required.

## Public studio update • 15 December 2026

PASSED • All 24 automated tests. Chrome 151 checked each speed menu across the seven presets, decoded and previewed a five-minute WAV and generated speech without the former checkbox. The reference scan considers all five minutes and selects up to ten seconds for Pocket TTS. The 11-minute H.264 1080p synthetic slide fixture loaded and exported in Original mode with a short cloned line and intentional silence. This checks duration handling, not eleven minutes of continuous speech.

A single local browser comparison with the same fixture and short prompt measured 49.1 s versus 45.7 s for initial generation including model loading, and 11.7 s versus 5.6 s for export. Asset delivery used a local test harness. System load, synthetic speech duration, caching and hardware vary. These are observations rather than promised performance.
