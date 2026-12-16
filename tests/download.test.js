import test from "node:test";
import assert from "node:assert/strict";
import { filename, saveMedia } from "../downloads.js";

test("keep Unicode and base names, replace extensions, handle Windows filenames", () => {
  assert.equal(filename("பாடம் 2.mp4", "wav"), "பாடம் 2.wav");
  assert.equal(filename("Week 3.1.MP4", "mp4"), "Week 3.1.mp4");
  assert.equal(filename("math: first/second", "mp4"), "math_ first_second.mp4");
  assert.equal(filename("CON", "mp4"), "_CON.mp4");
  assert.equal(filename("  ", "wav"), "VoiceSync_Narration.wav");
});
test("reject missing and empty files", async () => {
  await assert.rejects(saveMedia(null, "a.mp4"), /empty/);
  await assert.rejects(saveMedia(new Blob([]), "a.wav"), /empty/);
});
test("cancel never forces a second download, write failure aborts and offers recovery", async () => {
  const file = new Blob(["example"]);
  const w = { isSecureContext: true };
  w.top = w;
  globalThis.window = w;
  try {
    w.showSaveFilePicker = async () => {
      throw new DOMException("dismissed", "AbortError");
    };
    const cancel = await saveMedia(file, "a.mp4");
    assert.match(cancel.message, /cancelled/);
    let aborted = false;
    w.showSaveFilePicker = async () => ({
      createWritable: async () => ({
        write: async () => {
          throw new DOMException("quota", "QuotaExceededError");
        },
        abort: async () => {
          aborted = true;
        },
      }),
    });
    const result = await saveMedia(file, "a.wav");
    assert.ok(aborted && result.error && result.retry);
    assert.match(result.message, /disk space/);
  } finally {
    delete globalThis.window;
  }
});
