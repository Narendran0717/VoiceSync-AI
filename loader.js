import assets from "./assets.js";
async function fetchWithProgress(url, label, onProgress) {
  const { parts, size, hash } = assets[url.split("/").pop()];
  const cache = await openCache();
  const bytes = new Uint8Array(size);
  for (let attempt = 0; attempt < 2; attempt++) {
    let loaded = 0;
    // Keep at most one extra 12 MB part in flight. Verification still
    // happens on the reassembled model before any session sees its bytes.
    const request = async (path) => {
      try {
        const hit = await cache?.match(path).catch(() => null);
        const response =
          hit || (await fetch(path, { cache: attempt ? "reload" : "default" }));
        return { response, hit };
      } catch (error) {
        return { error };
      }
    };
    let next = request(parts[0]);
    for (const [index, path] of parts.entries()) {
      const { response, hit, error } = await next;
      if (error) throw error;
      if (!response.ok)
        throw Error(
          "Model download failed for " +
            label +
            ". Check connection and retry.",
        );
      if (index + 1 < parts.length) next = request(parts[index + 1]);
      const offset = loaded;
      const reader = response.body.getReader();
      let lastPercent = -1;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (loaded + value.length > size) break;
        bytes.set(value, loaded);
        loaded += value.length;
        const percent = Math.floor((loaded * 100) / size);
        if (percent !== lastPercent) {
          lastPercent = percent;
          onProgress?.({ label, loaded, total: size, fromCache: !!hit });
        }
      }
      if (!hit)
        await cache
          ?.put(path, new Response(bytes.slice(offset, loaded)))
          .catch(() => {});
    }
    if (
      loaded === size &&
      Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
        (v) => v.toString(16).padStart(2, "0"),
      ).join("") === hash
    )
      return bytes;
    for (const path of parts) await cache?.delete(path).catch(() => {});
  }
  throw Error("Model verification failed. Check space and reload.");
}
