# Troubleshooting

| Symptom | What to do |
|---|---|
| Sign-in or unauthorized page | The site is public. Open the current link directly in a browser. |
| Generate button disabled | Select a readable voice file up to five minutes long and enter English text. |
| Download or initialization error | Confirm HTTPS, free space, current desktop Chrome or Edge and normal browsing mode. Retry. If model verification keeps failing, download any work first, then clear this site's data. |
| Robotic or inaccurate voice | Use one clear voice, minimal room echo and no music. Check the selected excerpt. Spell out unusual words and regenerate a sentence. Speaker identity, accent and emotion are approximate. |
| Excessive pauses | Short scripts create long gaps. Add narration or use manual timing. A single short sentence can leave a long silent ending. |
| Overlap or excessive speed | Increase the interval, shorten text or choose a faster delivery. The automatic fitting limit is 1.18×. Recalculate overwrites manual edits. |
| Missed slide, repeated text or bad OCR | Import an English SRT or WebVTT, use timestamps or edit segments. Reading sparse frames can miss fast animations and handwriting. Disable slide reading for faster scans. |
| Encoding disabled or no video | Use H.264 MP4. Playback, decoding, packet copy and H.264 encoding are separate browser capabilities. Try Original. |
| Slow or memory-heavy job | Keep the tab foregrounded, close other applications and plug in the laptop. Full PCM, weights and output still require memory. Cancel and retry. For limited devices use shorter lessons. |
| Missing alignment audio | Return the playhead to zero and select Preview mix. The source is temporarily muted. The downloaded narration WAV contains the standalone voice. MP4 contains the aligned track. |

## Downloading MP4 and narration WAV

Open the studio directly in Chrome or Edge when possible. Click the download button and choose a file location when prompted. A custom output name applies to both formats. Each file gets the correct extension. Existing downloads and the playback preview use separate URLs.

- **Save cancelled** keeps the generated file ready. Select **Use browser download** if the native dialog is unavailable or you want the default downloads folder.
- **Download requested** means the browser received a request. Check its downloads list. Browser policy can silently block a link.
- **Embedded view** may restrict downloads. Use **Open file in a new tab** and click the filename there if the host permits new tabs. Otherwise right-click the filename and choose Save link as, or use the media player's Save As menu.
- **Write failed** means the file could not be committed. Check storage space and folder permissions, then retry. Keep the project open until saving finishes.
