// Read conventional, non-fragmented ISO BMFF timed-text tracks by byte range.
// Skip unknown boxes. Media payloads are never loaded as one large array.
const utf8 = new TextDecoder();
const type = (d, p) =>
  utf8.decode(new Uint8Array(d.buffer, d.byteOffset + p, 4));
export async function embedded(file, signal) {
  const read = async (p, n) => {
    signal.throwIfAborted();
    if (!Number.isSafeInteger(p) || p < 0 || p + n > file.size)
      throw Error("Bad MP4 offset");
    return new DataView(await file.slice(p, p + n).arrayBuffer());
  };
  let movie;
  for (let pos = 0; pos + 8 <= file.size;) {
    const h = await read(pos, Math.min(file.size - pos, 16));
    const wide = h.getUint32(0) === 1,
      head = wide ? 16 : 8,
      n = wide ? Number(h.getBigUint64(8)) : h.getUint32(0);
    if (n < head || pos + n > file.size) return [];
    if (type(h, 4) === "moov") {
      if (n > 64 * 1024 * 1024) throw Error("Large caption index");
      movie = await read(pos + head, n - head);
      break;
    }
    pos += n;
  }
  if (!movie) return [];
  function boxes(parent, key) {
    const a = [];
    for (let i = 0; i + 8 <= parent.byteLength;) {
      const n = parent.getUint32(i);
      if (n < 8 || i + n > parent.byteLength) break;
      if (type(parent, i + 4) === key)
        a.push(new DataView(parent.buffer, parent.byteOffset + i + 8, n - 8));
      i += n;
    }
    return a;
  }
  const get = (p, k) => boxes(p, k)[0];
  for (const tr of boxes(movie, "trak")) {
    const mdia = get(tr, "mdia");
    if (!mdia || !["sbtl", "subt", "text"].includes(type(get(mdia, "hdlr"), 8)))
      continue;
    const mdhd = get(mdia, "mdhd"),
      scale = mdhd.getUint32(mdhd.getUint8(0) ? 20 : 12);
    const table = get(get(mdia, "minf"), "stbl"),
      box = (k) => get(table, k);
    const desc = box("stsd");
    if (!scale || type(desc, 12) !== "tx3g") continue;
    const times = box("stts"),
      mapping = box("stsc"),
      sizes = box("stsz"),
      wide = box("co64"),
      offsets = wide || box("stco");
    if (!times || !mapping || !sizes || !offsets) continue;
    let run = 0,
      time = 0,
      remaining = 0,
      sample = 0,
      group = 0,
      delta = 0;
    const out = [];
    const edits = get(tr, "edts"),
      list = edits && get(edits, "elst"),
      mv = get(movie, "mvhd");
    if (list && mv) {
      const tick = mv.getUint32(mv.getUint8(0) ? 20 : 12),
        v1 = list.getUint8(0);
      for (let k = 0; k < list.getUint32(4); k++) {
        const p = 8 + k * (v1 ? 20 : 12);
        const media = v1
          ? Number(list.getBigInt64(p + 8))
          : list.getInt32(p + 4);
        if (media === -1)
          time +=
            ((v1 ? Number(list.getBigUint64(p)) : list.getUint32(p)) * scale) /
            tick;
        else {
          time -= media;
          break;
        }
      }
    }
    for (let i = 0; i < offsets.getUint32(4); i++) {
      let off = wide
        ? Number(offsets.getBigUint64(8 + 8 * i))
        : offsets.getUint32(8 + 4 * i);
      while (
        group + 1 < mapping.getUint32(4) &&
        mapping.getUint32(20 + group * 12) <= i + 1
      )
        group++;
      const count = mapping.getUint32(12 + group * 12);
      for (let k = 0; k < count && sample < sizes.getUint32(8); k++, sample++) {
        if (!remaining) {
          remaining = times.getUint32(8 + 8 * run);
          delta = times.getUint32(12 + 8 * run++);
          if (!remaining) throw Error("Empty time entry");
        }
        const size = sizes.getUint32(4) || sizes.getUint32(12 + 4 * sample);
        if (size > 2) {
          const d = await read(off, Math.min(65537, size)),
            len = d.getUint16(0);
          if (len && len + 2 <= size)
            out.push({
              t: Math.max(0, time / scale),
              text: utf8.decode(new Uint8Array(d.buffer, 2, len)),
              kind: "Embedded caption",
            });
        }
        time += delta;
        remaining--;
        off += size;
      }
    }
    if (out.length) return out;
  }
  return [];
}
