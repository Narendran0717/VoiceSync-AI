# Distribution notes

Tamil narration uses the [ValluvarNeural medium voice](https://huggingface.co/Jeyaram-K/piper-tamil-voices) by Jeyaram-K under Apache 2.0. The pronunciation module is [@diffusionstudio/piper-wasm](https://github.com/diffusion-studio/piper-wasm) 1.0.0, with a default export appended to its JavaScript wrapper. See the public credits for the eSpeak NG sources and licenses.

See public/credits.txt for bundled notices and package-lock.json for exact versions. Original code is MIT under LICENSE. Dependency and model rights remain separate.

- [Kyutai Pocket TTS](https://huggingface.co/kyutai/pocket-tts) and [vlapky ONNX export](https://huggingface.co/vlapky/pocket-tts-onnx) identify CC BY 4.0. Preserve attribution, license links and modification notices. English INT8 files are split without changing their reassembled bytes. No built-in speaker bank is bundled.
- pocket-tts-js 0.1.0, MIT. Build-time changes replace the loader and reject incomplete chunks. ONNX Runtime Web 1.20.1, MIT. React, React DOM, Vite and number-to-words use MIT licenses. See the Lucide notice for icon terms.
- Tesseract.js and its engine use Apache 2.0. The English trained data is provided by @tesseract.js-data/eng. Keep the relevant upstream notices.
- Mediabunny and @mediabunny/aac-encoder 1.66.7 use MPL 2.0. The fallback encoder includes FFmpeg under LGPL 2.1 or later. See the credits file for the source revision, license and rebuild links. Rebuild the extension against replacement FFmpeg and install the resulting package before rebuilding this site. Confirm redistribution and local codec obligations before wider release.
