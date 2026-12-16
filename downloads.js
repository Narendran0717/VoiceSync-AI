// Keep the preview URL under useURL's ownership. A download URL is independent
// so editing or replacing the preview cannot cancel a pending browser request.
const links = new WeakMap();

export function filename(input, format) {
  const stem = String(input ?? "")
    .trim()
    .replace(/\.(mp4|wav)$/i, "")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")
    .replace(/[. ]+$/, "");
  const base =
    stem || (format === "wav" ? "VoiceSync_Narration" : "VoiceSync_AI_Output");
  const prefix = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(base)
    ? "_"
    : "";
  return prefix + base + "." + format;
}

function framePolicy() {
  if (window.top === window) return "standalone";
  try {
    const el = window.frameElement;
    if (el?.hasAttribute("sandbox") && !el.sandbox.contains("allow-downloads"))
      return "restricted";
  } catch {
    // A cross-origin embed need not expose its container.
  }
  return "embedded";
}

function requestDownload(blob, name) {
  const link = document.createElement("a");
  let href = links.get(blob);
  if (!href) {
    href = URL.createObjectURL(blob);
    links.set(blob, href);
    // Browsers have no completion event for <a download>. Allow ample time
    // for the hand-off, including a user's Save As dialog, before cleanup.
    setTimeout(() => {
      links.delete(blob);
      URL.revokeObjectURL(href);
    }, 300000);
  }
  link.href = href;
  link.download = name;
  link.hidden = true;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
  }
}

export async function saveMedia(blob, name, direct = false) {
  if (!(blob instanceof Blob) || blob.size === 0)
    throw new Error(
      "This file is empty or unavailable. Generate it again before saving.",
    );
  const policy = framePolicy();
  const video = name.endsWith(".mp4");
  const format = video ? "MP4" : "WAV";
  let reason = "";
  if (
    !direct &&
    window.isSecureContext &&
    typeof window.showSaveFilePicker === "function"
  ) {
    let handle;
    try {
      // No awaits before the picker. It needs the original button gesture.
      handle = await window.showSaveFilePicker({
        suggestedName: name,
        types: [
          {
            description: video ? "MP4 video" : "WAV audio",
            accept: video
              ? { "video/mp4": [".mp4"] }
              : { "audio/wav": [".wav"] },
          },
        ],
      });
    } catch (e) {
      if (e.name === "AbortError")
        return {
          message: "Save cancelled. Your file is still available.",
          retry: true,
        };
      reason = "Save As is unavailable here. ";
    }
    if (handle) {
      let writer;
      try {
        writer = await handle.createWritable();
        await writer.write(blob);
        await writer.close();
        return { message: "Saved " + (handle.name || name) };
      } catch (e) {
        try {
          await writer?.abort();
        } catch {
          /* already closed */
        }
        const detail =
          e.name === "QuotaExceededError"
            ? "Free some disk space."
            : e.name === "NotAllowedError"
              ? "Choose a folder you can write to."
              : "Check the destination folder and available space.";
        return {
          message: "Could not write the " + format + ". " + detail,
          retry: true,
          error: true,
        };
      }
    }
  }
  if (policy === "restricted")
    return {
      message:
        "This embedded view blocks downloads. Open the file in a new tab or use the player’s Save As menu.",
      help: true,
      error: true,
    };
  try {
    requestDownload(blob, name);
  } catch {
    return {
      message:
        "The browser could not start this download. Use the media’s Save As menu.",
      help: true,
      error: true,
    };
  }
  // A successful click cannot tell us whether the browser accepted the file.
  return {
    message:
      reason +
      "Download requested. Check Downloads (Ctrl+J)." +
      (policy === "embedded" ? " This embedded view may block downloads." : ""),
    help: true,
  };
}

// Optional user-initiated recovery in an embedded browser. Never navigate away
// from the generated project. The browser controls popup and download policy.
export function openSaveTab(blob, name) {
  const tab = window.open("about:blank", "_blank");
  if (!tab)
    return "This view blocked the new tab. Use the media’s Save As menu.";
  try {
    tab.opener = null;
    const doc = tab.document;
    doc.title = "VoiceSync AI · " + name;
    const href = tab.URL.createObjectURL(blob);
    const player = doc.createElement(name.endsWith(".mp4") ? "video" : "audio");
    player.controls = true;
    player.src = href;
    const link = doc.createElement("a");
    link.download = name;
    link.href = href;
    link.textContent = "Download " + name;
    const note = doc.createElement("p");
    note.textContent =
      "If downloads are restricted, use the player’s Save As menu. Keep this tab open until the file has saved.";
    const css = doc.createElement("style");
    css.textContent =
      "body{background:#0d1324;color:#c8d2ea;font:16px/1.6 system-ui;margin:6vh auto;width:min(92%,900px)}video,audio{display:block;max-height:64vh;width:100%;margin-bottom:24px}a{color:#c1afff;overflow-wrap:anywhere}";
    doc.head.append(css);
    doc.body.append(player, link, note);
    // The new document owns the URL and releases it when it closes.
    return "";
  } catch {
    tab.close();
    return "Unable to open a separate save tab. Use the media’s Save As menu.";
  }
}
