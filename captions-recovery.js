import { parseSrt } from "./core.js";

// Keep the source block intact except for its body. In particular, Tamil
// editors should see the uploaded words, not the pronunciation expansion.
export function editCaption(script, index, value, language) {
  const text = value.trim().replace(/\r\n?/g, "\n");
  if (!text || /\n[ \t]*\n|-->/.test(text))
    throw Error("Enter caption text without blank lines or timestamps.");
  const parts = script
    .replace(/\r\n?/g, "\n")
    .trim()
    .split(/(\n(?:[ \t]*\n)+)/);
  const block = parts[2 * index];
  const end = block.indexOf("\n", block.indexOf("-->"));
  parts[2 * index] = block.slice(0, end + 1) + text;
  const source = parts.join("");
  return { source, parsed: parseSrt(source, language) };
}

export function failedIndexes(rows) {
  return rows.flatMap((r, i) => (r.failure ? [i] : []));
}

export function canExport(rows, approvedRows) {
  return (
    rows.some((r) => r.pcm.length) &&
    (rows === approvedRows || !rows.some((r) => r.failure))
  );
}

export function exportWarning(rows) {
  const failed = rows.filter((r) => r.failure);
  const missing = failed.filter((r) => !r.pcm.length).length;
  const old = failed.length - missing;
  return [
    missing &&
      (missing === 1 ? "1 silent caption" : missing + " silent captions"),
    old && (old === 1 ? "1 previous take" : old + " previous takes"),
  ]
    .filter(Boolean)
    .join(" and ");
}

// A missing take is a zero-length clip, never a deleted row. The mixer
// allocates silence once for the track, even for very long failed captions.
export async function runCaptions(
  parsed,
  render,
  signal,
  report,
  { previous = [], indexes = parsed.map((_, i) => i), progress, onCancel } = {},
) {
  const result = parsed.map(
    (row, i) =>
      previous[i] ?? {
        ...row,
        pcm: new Float32Array(),
        failure: "Generation cancelled before this caption finished.",
      },
  );
  let done = 0,
    failed = 0;
  const update = () =>
    progress?.({
      generated: done - failed,
      failed,
      remaining: indexes.length - done,
      total: indexes.length,
    });
  const cancel = () => {
    if (done) onCancel?.(result.slice());
  };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    update();
    for (const index of indexes) {
      signal.throwIfAborted();
      const row = parsed[index],
        prior = result[index];
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const clip = await render(row, index, attempt);
          signal.throwIfAborted();
          result[index] = { ...prior, ...clip, failure: null };
          break;
        } catch (err) {
          signal.throwIfAborted();
          if (err?.name === "AbortError" || err?.engineUnavailable) {
            cancel();
            throw err;
          }
          // English phrase recovery already retries incomplete speech.
          if (!attempt && !err?.retried) {
            report("Retrying caption " + (index + 1));
            continue;
          }
          result[index] = {
            ...prior,
            ...row,
            failure: err?.message || "Speech generation failed.",
          };
          failed++;
          break;
        }
      }
      done++;
      update();
    }
    return result;
  } finally {
    signal.removeEventListener("abort", cancel);
  }
}
