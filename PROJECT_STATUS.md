# Status on 15 December 2026

**Public link.** Anyone with the link can open the studio. It replaces the local backend in the visitor workflow. The previous Python project is preserved separately. This release is suitable for a supervised project demonstration with permissioned audio.

Test environment was a Linux cloud sandbox with Chrome for Testing headless shell 151.0.7922.34. Hosted sign-in and playback on the owner's own hardware remain to be verified. The full-length video, long narration and reference-conditioned speech were measured in distinct trials. A full ten minutes of continuously spoken, human-reviewed Indian English narration has not been validated.

Automatic matching uses observable cues and estimates. It can miss writing, changes between samples, OCR errors and repeated slides. There is no local ASR or lip tracking. WebGPU is not enabled. Script presets adjust timing without claiming control over emotion. The model does not guarantee identical pronunciation or speaker identity. Require review before sharing.

See TEST_RESULTS.md for evidence, DEPLOYMENT.md for permissions and README.md for the walkthrough.
