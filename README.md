# VoiceSync AI

Clone Your Voice. Synchronize Your Video.

[Open the public studio](https://voicesync-studio-ari.azuretang8192.chatgpt.site). Anyone with the link can use it. Desktop Chrome or Edge over HTTPS is recommended. No software installation or AI subscription is part of the visitor workflow. First generation downloads 146,243,630 bytes of model assets plus about 11 MB of runtime. Network transfer and memory use vary.

## Tamil narration

Choose **Import SRT** under **Narration script** or type your text. **Auto-detect** chooses Tamil for a script containing Tamil characters. Choose **Tamil · தமிழ்** manually for number-only captions or equations. One voice is used throughout the script. Language selection does not translate English into Tamil.

The built-in Valluvar Tamil voice needs no recording. The first Tamil generation downloads about 94 MB including the runtime and pronunciation data. Check **Pronunciation preview** for maths and numbers. **Generate Tamil voice from SRT** preserves caption timing in the WAV and video. You can also generate plain Tamil narration. Switch to English to use your uploaded reference again.

## Make an English lesson

1. Choose **Original voice** and add a clear solo English recording up to five minutes long that you have permission to use. The player previews the whole recording. The model uses a high-activity excerpt of up to ten seconds, indicated below the player.
2. Paste your script. Preview the expanded maths and edit any ambiguous expressions. Use one line per timed passage, for example `[00:00–00:08] Welcome to class.` Teacher is the default. Presets affect pace and gaps. Select a speed of 1× or higher if needed.
3. Select **Generate Cloned Voice**. Keep the tab open. Check every sentence in **Listen by sentence**. Retry individual sentences or download the untimed WAV.
4. Add a source video at any point. Prefer an H.264 MP4. Check the dimensions and duration. All existing sound, including background music, will be removed.
5. Choose **Automatic** and **Analyze & align** to use cuts, audio activity, captions and optional English slide OCR. Import SRT or WebVTT if available. **Fit duration** distributes gaps. **Manual** lets you move clips by their centres, resize by their edges or enter seconds and press Enter. Use Zoom to inspect short clips. Explicit script timings take priority when recalculating.
6. Scrub to the beginning and select **Preview mix**. Press Escape to stop. Check estimated matches, pauses and sentence endings. Resolve timing warnings and confirm review.
7. Choose Original for a packet copy, Balanced for a full-size re-encode or Compressed for up to 720p. Select **Generate Synchronized Video**. Play the result, edit its filename and download. Save before resetting. Disclose the use of synthetic speech.

## Narrate an SRT file

After adding **Original voice**, use **Import SRT** in **Narration script**, drop an English UTF-8 SRT file on the editor, or paste its contents. You can edit captions and their timestamps directly. **Back to text** restores your previous plain script.

Choose **Generate voice from SRT**. Each caption starts at its timestamp, and long internal pauses are shortened first. If a line still needs more than 1.5× speed, it can use up to 1.5 seconds of following silence, leaving 80 ms before the next caption when available. Speech above 2× triggers a clarity warning. Listen by caption before exporting. Overlapping timestamps still require correction. **Download WAV** saves the timed track through the last caption or its fitted audio, including any gap used at the end of an attached video.

For video, review the timeline and use **Preview mix**. Timeline edits also update the WAV. **Restore SRT times** undoes timing adjustments. Confirm the timing and choose **Generate Synchronized Video**. The separate **Import SRT / VTT** control in Automatic mode supplies alignment hints for a plain script.

## For developers

Use Node 24 and npm. In the browser project directory run `npm ci`, `npm test`, then `npm run dev`. Use `npm run build` for a static dist directory. Serve via HTTPS or localhost, never file URLs. prepare.mjs verifies pinned model checksums, creates same-origin chunks, copies runtime assets and adapts the inference worker. Delete a damaged file in .weights before rebuilding. The application has no backend, user database, credentials or personal media uploads.

The backup includes the earlier Python application separately for reference. Never expose that backend as part of this site. See DEPLOYMENT.md, TEST_RESULTS.md and COLLEGE_PROJECT_REPORT.md for operating limits and evidence.

## Mathematics narration

Type the expression into the narration script or an SRT cue. Use 10^(n-1) or 10ⁿ⁻¹ for a grouped exponent, and 10^n - 1 for subtraction after exponentiation. Use explicit multiplication (×) for ambiguous variables, brackets for grouped fractions, and select Tamil for equations without Tamil letters. Check Pronunciation preview, then listen to each generated clip. The app does not extract a script from pictures of equations.

The speech rules cover common school notation and selected LaTeX commands, not a complete LaTeX parser. A PDF can lose raised or lowered text when copied. Retype powers with ^ and subscripts with _ if that happens. If a spoken formula is too long for its caption, extend the cue or simplify the wording.
