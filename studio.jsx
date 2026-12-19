import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  AudioLines,
  Mic,
  Video,
  FileText,
  Captions,
  WandSparkles,
  RefreshCcw,
  RotateCcw,
  Upload,
  Download,
  Trash2,
  MonitorCheck,
  SlidersHorizontal,
  Play,
  Pause,
  Music2,
  Film,
  ScanLine,
  Timer,
  MousePointer2,
  Check,
  ChevronDown,
  LoaderCircle,
  ZoomIn,
  ZoomOut,
  X,
  Headphones,
  ShieldCheck,
} from "lucide-react";
import {
  styles,
  parse,
  parseSrt,
  speechText,
  reference,
  plan,
  issue,
  mix,
  maxGapSeconds,
  join,
  wav,
  clock,
  R,
  subtitles,
} from "./core";
import { generate, dispose, decode } from "./voice";
import {
  canExport,
  editCaption,
  failedIndexes,
  exportWarning,
} from "./captions-recovery";
import { CaptionReview } from "./caption-review";
import { languageFor } from "./tamil";
import { filename, saveMedia, openSaveTab } from "./downloads";
import { inspect, render, analyze, narrationBitrate } from "./media";
import "./style.css";
const size = (n) =>
  n > 1e9 ? (n / 1e9).toFixed(2) + " GB" : (n / 1e6).toFixed(2) + " MB";
const url = (blob) => URL.createObjectURL(blob);
const preciseClock = (t) => {
  const ms = Math.round(t * 1000);
  return clock(ms / 1000) + "." + String(ms % 1000).padStart(3, "0");
};
function useURL(blob) {
  const [u, set] = useState();
  useEffect(() => {
    if (!blob) {
      set();
      return;
    }
    const s = url(blob);
    set(s);
    return () => URL.revokeObjectURL(s);
  }, [blob]);
  return u;
}
function Wave({ pcm, player }) {
  const ref = useRef();
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas.getContext("2d");
    const paint = () => {
      const ratio = player.current?.currentTime / player.current?.duration || 0;
      ctx.clearRect(0, 0, 960, 96);
      const g = ctx.createLinearGradient(0, 0, 960, 0);
      g.addColorStop(0, "#609dff");
      g.addColorStop(0.55, "#9478ff");
      g.addColorStop(1, "#c384ff");
      for (let i = 0; i < 160; i++) {
        let peak = 0;
        for (
          let k = Math.floor((i * pcm.length) / 160);
          k < ((i + 1) * pcm.length) / 160;
          k += Math.max(1, Math.floor(pcm.length / 200000))
        )
          peak = Math.max(peak, Math.abs(pcm[k]));
        ctx.fillStyle = i / 160 < ratio ? "#59ebc3" : g;
        const h = 3 + 90 * Math.sqrt(peak);
        ctx.beginPath();
        ctx.roundRect(i * 6, 48 - h / 2, 3.8, h, 2);
        ctx.fill();
      }
    };
    paint();
    const el = player.current;
    el?.addEventListener("timeupdate", paint);
    return () => el?.removeEventListener("timeupdate", paint);
  }, [pcm]);
  return (
    <canvas
      aria-hidden="true"
      width="960"
      height="96"
      ref={ref}
      onClick={(e) => {
        const a = player.current;
        if (a?.duration)
          a.currentTime =
            (a.duration * e.nativeEvent.offsetX) / e.currentTarget.clientWidth;
      }}
    />
  );
}
function Player({ pcm, src, playerRef }) {
  const local = useRef(),
    el = playerRef || local,
    [playing, set] = useState(false),
    [time, seek] = useState(0);
  return (
    <div className="player">
      <audio
        ref={el}
        src={src}
        onTimeUpdate={(e) => seek(e.target.currentTime)}
        onPlay={() => set(true)}
        onPause={() => set(false)}
      />
      <button
        aria-label={playing ? "Pause" : "Play"}
        onClick={() => (playing ? el.current.pause() : el.current.play())}
      >
        {playing ? <Pause /> : <Play />}
      </button>
      <div className="track">
        <Wave pcm={pcm} player={el} />
        <input
          aria-label="Seek audio"
          type="range"
          value={time}
          min="0"
          step=".01"
          max={pcm.length / R}
          onChange={(e) => (el.current.currentTime = +e.target.value)}
        />
      </div>
      <small>
        {clock(time)} / {clock(pcm.length / R)}
      </small>
    </div>
  );
}
function UploadBox({ type, data, onFile, clear, input }) {
  const video = type === "video";
  const [over, hover] = useState(false);
  return (
    <>
      <input
        type="file"
        ref={input}
        hidden
        aria-label={video ? "Choose video" : "Choose voice"}
        accept={video ? "video/*,.mkv,.mov,.avi" : "audio/*,.m4a,.flac"}
        onChange={(e) => {
          if (e.target.files[0]) onFile(e.target.files[0]);
          e.target.value = "";
        }}
      />
      {data ? (
        <div className="row file">
          <strong>{data.file.name}</strong>
          <small>
            {size(data.file.size)} · {clock(data.duration)}
          </small>
          <button title="Replace" onClick={() => input.current.click()}>
            <RefreshCcw />
          </button>
          <button title="Remove" onClick={clear}>
            <Trash2 />
          </button>
        </div>
      ) : (
        <button
          className={"drop " + (over ? "over" : "")}
          onClick={() => input.current.click()}
          onDragOver={(e) => {
            e.preventDefault();
            hover(true);
          }}
          onDragLeave={() => hover(false)}
          onDrop={(e) => {
            e.preventDefault();
            hover(false);
            if (e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]);
          }}
        >
          <span className="up">
            <Upload />
          </span>
          <span>
            Drop {video ? "video" : "audio"} here or <b>browse files</b>
            <small>
              {video ? "MP4, MOV, WebM, MKV, AVI" : "MP3, WAV, M4A, FLAC, OGG"}
            </small>
          </span>
        </button>
      )}
    </>
  );
}
function Title({ n, icon: Icon, children, side }) {
  return (
    <div className="row head">
      <Icon />
      <h2>{children}</h2>
      {side}
    </div>
  );
}
function Timeline({ rows, total, edit, video, play, redo, preview }) {
  const [zoom, set] = useState(1),
    [idx, select] = useState(0),
    [now, time] = useState(0);
  const rail = useRef(),
    drag = useRef();
  const index = Math.min(idx, rows.length - 1),
    r = rows[index];
  useEffect(() => {
    const v = video.current;
    const tick = () => time(v.currentTime);
    v?.addEventListener("timeupdate", tick);
    return () => v?.removeEventListener("timeupdate", tick);
  }, [video.current]);
  function seek(t) {
    if (video.current) video.current.currentTime = t;
    time(t);
  }
  function change(i, data) {
    edit(rows.map((x, j) => (j === i ? { ...x, ...data, kind: "Manual" } : x)));
  }
  function move(e) {
    if (!drag.current) return;
    const { i, x, start, end, part } = drag.current,
      dx = ((e.clientX - x) / rail.current.clientWidth) * total;
    const lo = rows[i - 1]?.end || 0,
      hi = rows[i + 1]?.start ?? total;
    const d = Math.max(lo - start, Math.min(hi - end, dx));
    change(
      i,
      part === "left"
        ? { start: Math.max(lo, Math.min(end - 0.05, start + dx)) }
        : part === "right"
          ? { end: Math.min(hi, Math.max(start + 0.05, end + dx)) }
          : { start: start + d, end: end + d },
    );
  }
  return (
    <div className="editor">
      <div className="row">
        <strong>Timeline</strong>
        <small>
          {clock(now)} / {clock(total)}
        </small>
        <span className="spacer" />
        <button title="Zoom out" onClick={() => set(Math.max(1, zoom / 2))}>
          <ZoomOut />
        </button>
        <button
          title="Zoom in"
          disabled={zoom >= Math.max(32, total)}
          onClick={() => set(zoom * 2)}
        >
          <ZoomIn />
        </button>
      </div>
      <div className="scroll">
        <div
          className="rail"
          ref={rail}
          style={{ width: zoom * 100 + "%" }}
          onPointerMove={move}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          <div className="ticks">
            {Array.from({ length: Math.min(8 * zoom, 256) + 1 }, (_, i) => (
              <small key={i}>
                {clock((total * i) / Math.min(8 * zoom, 256))}
              </small>
            ))}
          </div>
          <input
            type="range"
            aria-label="Video playhead"
            min={0}
            max={total}
            step=".01"
            value={Math.min(now, total)}
            onChange={(e) => seek(+e.target.value)}
          />
          {rows.map((x, i) => (
            <button
              key={i}
              title={x.failure || x.text}
              className={
                "clip " +
                (i === index ? "selected" : "") +
                (x.failure ? " failed" : "")
              }
              style={{
                left: Math.max(0, (x.start / total) * 100) + "%",
                width: Math.max(0, ((x.end - x.start) / total) * 100) + "%",
              }}
              onFocus={() => select(i)}
              onPointerDown={(e) => {
                select(i);
                seek(x.start);
                drag.current = {
                  i,
                  x: e.clientX,
                  start: x.start,
                  end: x.end,
                  part: e.target.dataset.edge,
                };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
            >
              <i data-edge="left" />
              {i + 1} · {x.failure ? "Failed · " : ""}
              {x.text}
              <i data-edge="right" />
            </button>
          ))}
          <div className="line" style={{ left: (now / total) * 100 + "%" }} />
        </div>
      </div>
      <div className="row wrap">
        <select
          aria-label="Narration segment"
          value={index}
          onChange={(e) => {
            select(+e.target.value);
            seek(rows[+e.target.value].start);
          }}
        >
          {rows.map((x, i) => (
            <option key={i} value={i}>
              {i + 1}. {x.failure ? "Failed · " : ""}
              {x.text.slice(0, 50)}
            </option>
          ))}
        </select>
        <small>{r.kind}</small>
        {["start", "end"].map((k) => (
          <label key={k}>
            {k} (s){" "}
            <input
              type="number"
              min="0"
              max={total}
              step=".01"
              key={index + k + r[k]}
              defaultValue={+r[k].toFixed(3)}
              onBlur={(e) => {
                if (e.target.value !== String(+r[k].toFixed(3)))
                  change(index, { [k]: Number(e.target.value) });
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.target.blur();
              }}
            />
          </label>
        ))}
        <button disabled={!r.pcm.length} onClick={() => play(r)}>
          <Play /> Listen
        </button>
        <button onClick={() => redo(index)}>
          <RefreshCcw /> Regenerate
        </button>
        <button onClick={() => preview(now)}>
          <Headphones /> Preview mix
        </button>
      </div>
    </div>
  );
}
function App() {
  const [device, describe] = useState(""),
    [ref, setRef] = useState(),
    [video, setVideo] = useState(),
    [script, write] = useState(""),
    [languageChoice, setLanguage] = useState("auto"),
    [srtName, setSrtName] = useState(""),
    [timedTrack, setTimedTrack] = useState(null),
    [preset, choose] = useState("Teacher"),
    [override, adjust] = useState(0),
    [rows, setRows] = useState([]),
    [progress, setProgress] = useState(null),
    [approvedRows, approve] = useState(null),
    [mode, selectMode] = useState("Automatic"),
    [quality, setQuality] = useState("Original"),
    [result, setResult] = useState(),
    [busy, setBusy] = useState(""),
    [error, warn] = useState(""),
    [note, inform] = useState(""),
    [review, confirm] = useState(false),
    [ocr, read] = useState(true),
    [cues, setCues] = useState([]),
    [name, rename] = useState("VoiceSync_AI_Output"),
    [elapsed, tick] = useState(0);
  const vid = useRef(),
    original = useRef(),
    ain = useRef(),
    vin = useRef(),
    srtInput = useRef(),
    draft = useRef(""),
    job = useRef(),
    listen = useRef();
  useEffect(() => {
    const features = [
      navigator.hardwareConcurrency + " logical cores",
      navigator.deviceMemory
        ? "~" + navigator.deviceMemory + " GB browser memory estimate"
        : "",
      window.WebAssembly ? "WASM CPU" : "WebAssembly unavailable",
      typeof VideoEncoder === "function"
        ? "WebCodecs"
        : "Limited codec support",
    ];
    const summary = features.filter(Boolean).join(" · ");
    describe(summary);
    navigator.storage
      ?.estimate?.()
      .then((q) =>
        describe(
          summary +
            " · " +
            size(q.quota - q.usage) +
            " available in browser storage",
        ),
      )
      .catch(() => {});
  }, []);
  const [baseSpeed, pause] = styles[preset],
    speed = override || baseSpeed,
    total = video?.duration;
  const isSrt = !!srtName;
  const detected = languageFor(script);
  const language = languageChoice === "auto" ? detected : languageChoice;
  const tamil = language === "ta";
  const wrongLanguage = !tamil && detected === "ta";
  useEffect(() => dispose(), [language]);
  const { scriptRows, scriptError } = useMemo(() => {
    try {
      return {
        scriptRows: isSrt
          ? parseSrt(script, language)
          : parse(script, language),
      };
    } catch (e) {
      return { scriptRows: [], scriptError: e.message };
    }
  }, [script, isSrt, language]);
  const captionEnd = isSrt && scriptRows.at(-1)?.fixed[1];
  const words = (isSrt ? scriptRows.map((r) => r.text).join(" ") : script)
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const estimate =
    (scriptRows
      .map((r) => r.text)
      .join(" ")
      .split(/\s+/)
      .filter(Boolean).length *
      60) /
    (135 * speed);
  const plainAudio = useMemo(
    () =>
      !isSrt && rows.length
        ? join(
            rows.map((r) => r.pcm),
            Math.round(pause * R),
          )
        : null,
    [rows.length, rows[0]?.version, pause, isSrt],
  );
  // Rebuild the timed WAV after timeline edits, including edits to one cue.
  // Discard superseded mixes while the user is dragging a clip.
  const failures = isSrt ? failedIndexes(rows) : [];
  const hasSpeech = rows.some((r) => r.pcm.length);
  const incomplete = failures.length > 0;
  const blocked =
    isSrt && (!!scriptError || wrongLanguage || !canExport(rows, approvedRows));
  const lastEnd = isSrt && hasSpeech && rows.at(-1)?.end;
  const trackEnd =
    lastEnd &&
    Math.max(lastEnd, Math.min(total || lastEnd, lastEnd + maxGapSeconds));
  const trackError = isSrt && hasSpeech ? issue(rows, trackEnd) : "";
  useEffect(() => {
    setTimedTrack(null);
    if (!trackEnd || trackError) return;
    const c = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const details = [];
        const mixed = await mix(rows, trackEnd, c.signal, details);
        const pcm = mixed.subarray(
          0,
          Math.max(Math.round(lastEnd * R), details.at(-1).endSample),
        );
        if (!c.signal.aborted) setTimedTrack({ rows, pcm, details, trackEnd });
      } catch (e) {
        if (!c.signal.aborted)
          setTimedTrack({ rows, trackEnd, error: e.message });
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [rows, trackEnd, trackError, lastEnd]);
  const currentTrack =
    timedTrack?.rows === rows && timedTrack.trackEnd === trackEnd
      ? timedTrack
      : null;
  const fits = currentTrack?.details || [];
  const fast = fits.flatMap((f, i) => (f.speed > 2 ? [i + 1] : []));
  const audio = isSrt ? currentTrack?.pcm : plainAudio;
  const refURL = useURL(useMemo(() => ref && wav(ref.recording), [ref])),
    voiceBlob = useMemo(() => audio && wav(audio), [audio]),
    voiceURL = useURL(voiceBlob),
    source = useURL(video?.file),
    output = useURL(result?.blob);
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  async function download(format, direct = false) {
    if (savingRef.current || blocked) return;
    warn("");
    savingRef.current = true;
    setSaving(true);
    setNotice(null);
    const fileName = filename(
      format === "wav" && name === "VoiceSync_AI_Output" ? "" : name,
      format,
    );
    const blob = format === "wav" ? voiceBlob : result?.blob;
    try {
      const status = await saveMedia(blob, fileName, direct);
      setNotice({ ...status, format, fileName, blob });
    } catch (e) {
      setNotice({
        message: e.message || "Could not save this file.",
        error: true,
        format,
        fileName,
        blob,
      });
    } finally {
      setSaving(false);
      savingRef.current = false;
    }
  }
  const currentNotice =
    notice &&
    notice.blob === (notice.format === "wav" ? voiceBlob : result?.blob);
  useEffect(() => {
    if (!notice) return;
    if (!currentNotice) {
      setNotice(null);
      return;
    }
    if (notice.error || notice.retry) return;
    const timer = setTimeout(() => setNotice(null), notice.help ? 18000 : 4000);
    return () => clearTimeout(timer);
  }, [notice, currentNotice]);
  const opt = video?.options[quality],
    audioBytes = (total * narrationBitrate) / 8;
  const invalid = total && rows.length ? issue(rows, total) : "";
  function stop() {
    listen.current?.pause();
    if (listen.current) URL.revokeObjectURL(listen.current.src);
    listen.current = null;
    vid.current?.pause();
    for (const el of document.querySelectorAll("audio,video")) el.pause();
    if (vid.current) {
      vid.current.ontimeupdate =
        vid.current.onplay =
        vid.current.onpause =
        vid.current.onseeked =
          null;
      vid.current.muted = false;
    }
  }
  function invalidate() {
    setNotice(null);
    setResult(null);
    warn("");
    stop();
  }
  function clearVoice() {
    invalidate();
    approve(null);
    setRows([]);
    inform("");
    confirm(false);
  }
  function changeScript(value) {
    write(value);
    if (
      isSrt &&
      rows.length &&
      languageFor(value, languageChoice) === language
    ) {
      let parsed;
      try {
        parsed = parseSrt(value, language);
      } catch {
        // A caption may briefly be empty while the user retypes it.
        invalidate();
        confirm(false);
        approve(null);
        return;
      }
      if (
        parsed?.length === rows.length &&
        parsed.every(
          (r, i) =>
            r.fixed[0] === rows[i].fixed[0] && r.fixed[1] === rows[i].fixed[1],
        )
      ) {
        invalidate();
        confirm(false);
        approve(null);
        setRows(
          rows.map((r, i) =>
            r.sourceText === parsed[i].sourceText
              ? r
              : {
                  ...r,
                  ...parsed[i],
                  failure: "Text changed. Regenerate to hear the edit.",
                },
          ),
        );
        return;
      }
    }
    clearVoice();
  }
  function loadSrt(text, filename) {
    if (!isSrt) draft.current = script;
    setSrtName(filename);
    write(text);
    clearVoice();
  }
  function importSrt(file) {
    if (!file || job.current) return;
    run(async (signal) => {
      if (!/\.srt$/i.test(file.name))
        throw Error("Choose an .srt caption file.");
      const text = await file.text();
      signal.throwIfAborted();
      parseSrt(text, languageFor(text, languageChoice));
      loadSrt(text.replace(/\r\n?/g, "\n").trim(), file.name);
    });
  }
  function removeVoice() {
    dispose();
    clearVoice();
    setRef(null);
  }
  function selectSample(from) {
    try {
      const sample = reference(ref.recording, from);
      dispose();
      clearVoice();
      setRef({ ...ref, ...sample, manual: from != null });
    } catch (e) {
      warn(e.message);
    }
  }
  function removeVideo() {
    invalidate();
    setVideo(null);
    inform("");
    confirm(false);
    setCues([]);
    setQuality("Original");
  }
  useEffect(
    () => () => {
      result?.remove();
    },
    [result],
  );
  useEffect(() => {
    const key = (e) => {
      if (e.key === "Escape") stop();
    };
    window.addEventListener("keydown", key);
    return () => {
      dispose();
      stop();
      window.removeEventListener("keydown", key);
    };
  }, []);
  async function run(action) {
    if (job.current) return;
    const c = new AbortController();
    job.current = c;
    warn("");
    stop();
    setBusy("Preparing");
    tick(0);
    const start = Date.now(),
      timer = setInterval(
        () => tick(Math.floor((Date.now() - start) / 1000)),
        1000,
      );
    c.signal.onabort = () => clearInterval(timer);
    try {
      await action(c.signal, (s) => {
        if (!c.signal.aborted) setBusy(s);
      });
    } catch (e) {
      if (!c.signal.aborted)
        warn((e.message || String(e)) + " Retry with the same control.");
    } finally {
      clearInterval(timer);
      if (job.current === c) {
        job.current = null;
        setProgress(null);
        setBusy("");
      }
    }
  }
  function cancel() {
    job.current?.abort();
    job.current = null;
    dispose();
    setProgress(null);
    setBusy("");
    warn("Processing cancelled. You can retry.");
  }
  function timed(list, duration = total) {
    return plan(
      list,
      duration || list.reduce((s, r) => s + r.pcm.length / R + pause, 0),
      pause,
    );
  }
  function make(index, edit) {
    if ((!ref && !tamil) || wrongLanguage) return;
    run(async (signal, report) => {
      if (scriptError) throw Error(scriptError);
      const parsed = edit?.parsed ?? scriptRows;
      if (!parsed.length) throw Error("Enter narration text.");
      if (isSrt) {
        const indexes =
          index === "failed" ? failures : index == null ? undefined : [index];
        const commit = (clips) => {
          invalidate();
          approve(null);
          confirm(false);
          if (edit) write(edit.source);
          setRows(rows.length ? clips : timed(clips));
        };
        const clips = await generate(
          tamil ? null : ref,
          parsed,
          speed,
          report,
          signal,
          language,
          {
            previous: rows,
            indexes,
            progress: setProgress,
            onCancel: commit,
          },
        );
        signal.throwIfAborted();
        commit(clips);
        return;
      }
      if (index == null) clearVoice();
      else invalidate();
      const next = await generate(
        tamil ? null : ref,
        index == null ? parsed : [parsed[index]],
        speed,
        report,
        signal,
        language,
      );
      signal.throwIfAborted();
      const list =
        index == null
          ? timed(next)
          : rows.map((x, i) => (i === index ? { ...x, pcm: next[0].pcm } : x));
      list[0] = { ...list[0], version: Date.now() };
      setRows(list);
      confirm(false);
      if (index == null) inform("");
    });
  }
  function align() {
    run(async (signal, report) => {
      invalidate();
      const data =
        mode === "Automatic"
          ? await analyze(video, cues, ocr && !tamil, report, signal)
          : { evidence: [], note: "Duration-based placement." };
      signal.throwIfAborted();
      setRows(plan(rows, total, pause, data.evidence));
      inform(data.note);
      confirm(false);
    });
  }
  function play(pcm) {
    stop();
    const a = new Audio(url(wav(pcm)));
    listen.current = a;
    a.play().catch((e) => warn(e.message));
    return a;
  }
  function listenToRow(r) {
    if (isSrt && audio) {
      const start = Math.round(r.start * R);
      play(
        audio.subarray(
          start,
          fits[rows.indexOf(r)]?.endSample ?? Math.round(r.end * R),
        ),
      );
    } else play(r.pcm);
  }
  function preview(t) {
    run(async (signal, report) => {
      report("Preparing timed narration");
      const pcm = await mix(rows, total, signal);
      signal.throwIfAborted();
      const v = vid.current;
      const a = play(pcm);
      v.muted = true;
      v.currentTime = t >= total ? 0 : t;
      a.currentTime = v.currentTime;
      v.onpause = () => a.pause();
      v.onplay = () => {
        if (listen.current === a) {
          a.currentTime = v.currentTime;
          a.play();
        }
      };
      v.onseeked = () => {
        a.currentTime = v.currentTime;
      };
      v.ontimeupdate = () => {
        if (!v.paused && Math.abs(a.currentTime - v.currentTime) > 0.12)
          a.currentTime = v.currentTime;
      };
      await v.play();
      v.scrollIntoView({ block: "center" });
    });
  }
  function exportVideo() {
    if (blocked) return;
    run(async (signal, report) => {
      invalidate();
      report("Adjusting speech timing");
      const pcm = await mix(rows, total, signal);
      const out = await render(video, pcm, quality, report, signal);
      if (signal.aborted) {
        out.remove();
        return;
      }
      setResult(out);
      setTimeout(
        () =>
          document
            .querySelector("#result")
            ?.scrollIntoView({ behavior: "smooth" }),
        100,
      );
    });
  }
  const ready = !!(hasSpeech && video);
  return (
    <>
      <header>
        <div className="bar">
          <span className="brand">
            <AudioLines />
          </span>
          <strong>
            VoiceSync <b>AI</b>
          </strong>
          <span className="spacer" />
          <span className="badge">
            <ShieldCheck />
            On-device processing
          </span>
          <button
            onClick={() => {
              if (job.current) cancel();
              stop();
              dispose();
              location.reload();
            }}
          >
            <RotateCcw /> Reset project
          </button>
        </div>
      </header>
      <main>
        <div className="intro">
          <div>
            <h1>Voice studio</h1>
            <p>English and Tamil narration, timed to your video.</p>
          </div>
        </div>
        <fieldset disabled={!!busy}>
          <div className="grid">
            <div className="column">
              <section className="voice">
                <Title
                  n="1"
                  icon={Mic}
                  side={
                    (ref || tamil) && (
                      <span className="good">
                        <Check /> Ready
                      </span>
                    )
                  }
                >
                  {tamil ? "Tamil voice" : "Original voice"}
                </Title>
                {tamil ? (
                  <div className="tamil-voice">
                    <AudioLines />
                    <div>
                      <strong>
                        Valluvar · <span lang="ta">தமிழ்</span>
                      </strong>
                      <p>
                        Built-in Tamil voice.{" "}
                        {ref
                          ? "Your recording is kept for English only."
                          : "No recording needed."}
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    <UploadBox
                      type="audio"
                      data={ref}
                      input={ain}
                      clear={removeVoice}
                      onFile={(file) =>
                        run(async (signal) => {
                          removeVoice();
                          const r = await decode(file);
                          signal.throwIfAborted();
                          setRef(r);
                        })
                      }
                    />
                    {ref ? (
                      <>
                        <Player
                          pcm={ref.recording}
                          src={refURL}
                          playerRef={original}
                        />
                        <details className="sample">
                          <summary>
                            {ref.quality} · {ref.manual ? "Selected" : "Auto"}{" "}
                            sample {clock(ref.start)}–
                            {clock(ref.start + ref.pcm.length / R)}
                          </summary>
                          <p>
                            Choose a clear passage with one speaker. Set the
                            start on the recording above to use up to 10
                            seconds.
                          </p>
                          <div className="row wrap">
                            <button type="button" onClick={() => play(ref.pcm)}>
                              <Play /> Hear sample
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                selectSample(original.current.currentTime)
                              }
                            >
                              Use from here
                            </button>
                            {ref.manual && (
                              <button
                                type="button"
                                onClick={() => selectSample()}
                              >
                                Auto
                              </button>
                            )}
                          </div>
                          {rows.length > 0 && (
                            <small>
                              Changing the sample clears the generated
                              narration.
                            </small>
                          )}
                        </details>
                      </>
                    ) : (
                      <p>
                        Upload up to 5 minutes of clear speech from one person.
                      </p>
                    )}
                  </>
                )}
              </section>
              <section className="script">
                <Title
                  n="2"
                  icon={FileText}
                  side={
                    <button
                      className="srt-import"
                      onClick={() => srtInput.current.click()}
                    >
                      <Captions /> {isSrt ? "Replace SRT" : "Import SRT"}
                    </button>
                  }
                >
                  Narration script
                </Title>
                <div className="row language-row">
                  <label htmlFor="language">Language</label>
                  <select
                    id="language"
                    value={languageChoice}
                    onChange={(e) => {
                      setLanguage(e.target.value);
                      if (languageFor(script, e.target.value) !== language)
                        clearVoice();
                    }}
                  >
                    <option value="auto">
                      Auto-detect
                      {script.trim()
                        ? detected === "ta"
                          ? " · Tamil"
                          : " · English"
                        : ""}
                    </option>
                    <option value="en">English</option>
                    <option value="ta">Tamil · தமிழ்</option>
                  </select>
                </div>
                {wrongLanguage && (
                  <p className="warn" role="alert">
                    This script contains Tamil. Select Tamil or Auto-detect to
                    narrate it.
                  </p>
                )}
                {tamil && detected !== "ta" && (
                  <p>
                    Enter Tamil text or import Tamil captions. The voice reads
                    the text as written without translating it.
                  </p>
                )}
                <input
                  hidden
                  type="file"
                  accept=".srt"
                  ref={srtInput}
                  aria-label="Import SRT for narration"
                  onChange={(e) => {
                    importSrt(e.target.files[0]);
                    e.target.value = "";
                  }}
                />
                {isSrt && (
                  <div className="row srt-file">
                    <strong title={srtName}>{srtName}</strong>
                    <button
                      onClick={() => {
                        write(draft.current);
                        setSrtName("");
                        clearVoice();
                      }}
                    >
                      <X /> Back to text
                    </button>
                  </div>
                )}
                <textarea
                  aria-label="Narration script"
                  lang={language}
                  value={script}
                  className={isSrt ? "srt-editor" : ""}
                  spellCheck={!isSrt}
                  placeholder={
                    tamil
                      ? "தமிழில் எழுதவும் அல்லது SRT கோப்பைச் சேர்க்கவும்…"
                      : "Type in English or Tamil, paste captions or drop an SRT file…"
                  }
                  onDragOver={(e) => {
                    if (e.dataTransfer.types.includes("Files"))
                      e.preventDefault();
                  }}
                  onDrop={(e) => {
                    if (!e.dataTransfer.files.length) return;
                    e.preventDefault();
                    importSrt(e.dataTransfer.files[0]);
                  }}
                  onChange={(e) => {
                    if (
                      !isSrt &&
                      /^\s*\d+:[\d:.,]+\s*-->/m.test(e.target.value)
                    ) {
                      loadSrt(e.target.value, "Pasted SRT");
                      return;
                    }
                    changeScript(e.target.value);
                  }}
                />
                {isSrt ? (
                  <div className="stats srt-stats" aria-live="polite">
                    {scriptError ? (
                      <p className="warn">{scriptError}</p>
                    ) : (
                      <>
                        <div className="row wrap">
                          <small>
                            {scriptRows.length}{" "}
                            {scriptRows.length === 1 ? "caption" : "captions"} ·{" "}
                            {words} words
                          </small>
                          <span className="spacer" />
                          <small>
                            Ends at {preciseClock(captionEnd)}
                            {total ? " / " + clock(total) : ""}
                          </small>
                        </div>
                        {captionEnd > total + 0.00001 && (
                          <p className="warn">
                            Captions extend beyond the video. Adjust their times
                            for video export.
                          </p>
                        )}
                      </>
                    )}
                  </div>
                ) : (
                  <div className="row stats">
                    <small>
                      {words} words · {script.length} characters
                    </small>
                    <span className="spacer" />
                    <small className={estimate > total ? "warn" : ""}>
                      {estimate > total ? "May run long · " : ""}~
                      {clock(estimate)}
                      {total ? " / " + clock(total) : ""}
                    </small>
                  </div>
                )}
                {script && !scriptError && (
                  <details>
                    <summary>Pronunciation preview</summary>
                    <p>
                      {scriptRows
                        .map((x) => speechText(x, language))
                        .join(" ") ||
                        "Use [00:00–00:08] before each timed line."}
                    </p>
                    {!isSrt && (
                      <button
                        onClick={() => {
                          write(
                            scriptRows
                              .map(
                                (x) =>
                                  (x.fixed
                                    ? "[" + x.fixed.join("–") + "] "
                                    : "") + x.text,
                              )
                              .join("\n"),
                          );
                          clearVoice();
                        }}
                        disabled={!scriptRows.length}
                      >
                        Edit spoken text in script
                      </button>
                    )}
                  </details>
                )}
                <div className="row actions">
                  <select
                    aria-label="Narration preset"
                    title="Controls speed and pauses"
                    value={preset}
                    onChange={(e) => {
                      choose(e.target.value);
                      adjust(0);
                      clearVoice();
                    }}
                  >
                    {Object.keys(styles).map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Speech speed"
                    value={speed}
                    onChange={(e) => {
                      adjust(+e.target.value);
                      clearVoice();
                    }}
                  >
                    {Array.from(
                      new Set([0.9, 0.95, 1, baseSpeed, 1.05, 1.1, 1.15]),
                    ).map((x) => (
                      <option key={x} value={x}>
                        Speed · {x}×
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  className="primary"
                  disabled={
                    (!tamil && !ref) ||
                    wrongLanguage ||
                    !script.trim() ||
                    (isSrt && !!scriptError)
                  }
                  onClick={() => make(incomplete ? "failed" : undefined)}
                >
                  <WandSparkles />
                  {incomplete
                    ? "Retry all failed"
                    : rows.length
                      ? "Regenerate voice"
                      : tamil
                        ? isSrt
                          ? "Generate Tamil voice from SRT"
                          : "Generate Tamil voice"
                        : isSrt
                          ? "Generate voice from SRT"
                          : "Generate Cloned Voice"}
                </button>
                <small className="delivery">
                  {isSrt
                    ? "Keeps caption starts. Long lines use nearby silence before speeding up."
                    : pause + "s between sentences · Presets change pacing"}
                </small>
              </section>
            </div>
            <div className="column">
              <section className="video">
                <Title n="3" icon={Film}>
                  Source video
                </Title>
                <UploadBox
                  type="video"
                  data={video}
                  input={vin}
                  clear={removeVideo}
                  onFile={(file) =>
                    run(async (signal, report) => {
                      removeVideo();
                      report("Reading video tracks");
                      const data = await inspect(file);
                      signal.throwIfAborted();
                      setVideo(data);
                      if (!Object.values(data.options).some((x) => x.enabled))
                        warn(
                          "This browser cannot export this codec. Use an H.264 MP4.",
                        );
                      setQuality(
                        Object.keys(data.options).find(
                          (k) => data.options[k].enabled,
                        ) || "Original",
                      );
                      if (rows.length) setRows(timed(rows, data.duration));
                    })
                  }
                />
                {video ? (
                  <>
                    <video
                      controls
                      ref={vid}
                      src={source}
                      preload="auto"
                      playsInline
                    />
                    <small>
                      {video.w} × {video.h} · {video.fps.toFixed(2)} fps ·{" "}
                      {video.codec} · Audio {video.audio}
                    </small>
                  </>
                ) : (
                  <>
                    <p>H.264 MP4 recommended for original quality.</p>
                    <div className="muted">
                      <Film /> Original audio will be replaced.
                    </div>
                  </>
                )}
              </section>
              <section className="generated">
                <Title n="4" icon={AudioLines}>
                  Generated voice
                </Title>
                {isSrt && rows.length > 0 && !hasSpeech ? null : isSrt &&
                  rows.length > 0 &&
                  !audio ? (
                  <p
                    role="status"
                    className={trackError || currentTrack?.error ? "warn" : ""}
                  >
                    {trackError ||
                      currentTrack?.error ||
                      "Preparing timed narration…"}
                  </p>
                ) : audio ? (
                  <>
                    <Player pcm={audio} src={voiceURL} />
                    <div className="row wrap">
                      <button
                        type="button"
                        disabled={saving || blocked}
                        onClick={() => download("wav")}
                      >
                        <Download /> Download WAV
                      </button>
                      <small>
                        {rows.length} segments · {clock(audio.length / R)}
                      </small>
                    </div>
                    {fast.length ? (
                      <p className="warn" role="status">
                        Above 2× speed in{" "}
                        {fast.length === 1 ? "caption" : "captions"}{" "}
                        {fast.join(", ")}. Words may be hard to hear. Listen
                        before exporting.
                      </p>
                    ) : (
                      fits.some((f) => f.speed > 1.18) && (
                        <p className="warn">
                          Some captions needed faster speech. Check the timed
                          preview before exporting.
                        </p>
                      )
                    )}
                    {!isSrt && (
                      <details>
                        <summary>Listen by sentence</summary>
                        {rows.map((r, i) => (
                          <div className="row sentence" key={i}>
                            <button
                              title="Listen"
                              onClick={() => listenToRow(r)}
                            >
                              <Play />
                            </button>
                            <span>{r.text}</span>
                            <button
                              title="Regenerate sentence"
                              onClick={() => make(i)}
                            >
                              <RefreshCcw />
                            </button>
                          </div>
                        ))}
                      </details>
                    )}
                  </>
                ) : (
                  <div className="empty">
                    <div className="bars" aria-hidden="true">
                      {Array.from({ length: 92 }, (_, i) => (
                        <i
                          key={i}
                          style={{
                            height:
                              4 +
                              Math.abs(
                                Math.sin(i * 1.9) *
                                  Math.sin(i * 0.22) *
                                  Math.sin(i * 0.034),
                              ) *
                                47,
                          }}
                        />
                      ))}
                    </div>
                    <span>
                      {tamil
                        ? "Your Tamil narration will appear here"
                        : "Your cloned narration will appear here"}
                    </span>
                  </div>
                )}
                {isSrt && rows.length > 0 && !scriptError && !wrongLanguage && (
                  <CaptionReview
                    rows={rows}
                    fits={fits}
                    failures={failures}
                    time={preciseClock}
                    language={language}
                    onPlay={listenToRow}
                    onRetry={make}
                    onEdit={(index, text) => {
                      const edit = editCaption(script, index, text, language);
                      if (
                        languageFor(edit.source, languageChoice) !== language ||
                        (!tamil && languageFor(edit.source) === "ta")
                      )
                        throw Error(
                          "Keep the same narration language when editing one caption.",
                        );
                      make(index, edit);
                    }}
                  />
                )}
                {incomplete && hasSpeech && !scriptError && !wrongLanguage && (
                  <label className="check export-warning">
                    <input
                      type="checkbox"
                      checked={!blocked}
                      onChange={(e) => approve(e.target.checked ? rows : null)}
                    />
                    Allow WAV and video export with {exportWarning(rows)}.
                  </label>
                )}
              </section>
            </div>
          </div>
          <section className="sync">
            <div className="row wrap top">
              <Title n="5" icon={SlidersHorizontal}>
                Synchronization
              </Title>
              {isSrt ? (
                <span className="srt-sync">
                  <Captions /> SRT timestamps
                </span>
              ) : (
                <div className="modes">
                  {[
                    ["Automatic", ScanLine, "Match slides and pauses"],
                    ["Fit duration", Timer, "Spread speech across video"],
                    ["Manual", MousePointer2, "Edit segment timing"],
                  ].map(([label, Icon, desc]) => (
                    <button
                      key={label}
                      aria-pressed={mode === label}
                      onClick={() => {
                        selectMode(label);
                        invalidate();
                        inform("");
                        confirm(false);
                        if (ready && label !== "Manual") setRows(timed(rows));
                      }}
                    >
                      <div title={desc}>{label}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {ready && (
              <>
                <div className="row wrap tools">
                  {!isSrt && mode === "Automatic" && (
                    <>
                      {!tamil && (
                        <label>
                          <input
                            type="checkbox"
                            checked={ocr}
                            onChange={() => {
                              read(!ocr);
                              confirm(false);
                              inform("");
                              invalidate();
                            }}
                          />{" "}
                          Read slide text
                        </label>
                      )}
                      <label className="button import">
                        Import SRT / VTT
                        <input
                          type="file"
                          aria-label="Import captions"
                          accept=".vtt,.srt"
                          onChange={async (e) => {
                            const f = e.target.files[0];
                            if (f) {
                              const items = subtitles(await f.text());
                              setCues(items);
                              confirm(false);
                              inform("");
                              invalidate();
                              if (!items.length)
                                warn(
                                  "No subtitle timings found. Use SRT or WebVTT.",
                                );
                            }
                          }}
                        />
                      </label>
                      <small>{cues.length} cues</small>
                    </>
                  )}
                  <span className="spacer" />
                  {isSrt ? (
                    <button
                      onClick={() => {
                        invalidate();
                        setRows(timed(rows));
                        confirm(false);
                      }}
                    >
                      <RotateCcw /> Restore SRT times
                    </button>
                  ) : (
                    <button onClick={align}>
                      {mode === "Automatic"
                        ? "Analyze & align"
                        : "Recalculate timing"}
                    </button>
                  )}
                </div>
                <Timeline
                  rows={rows}
                  total={total}
                  edit={(list) => {
                    setRows(list);
                    invalidate();
                    confirm(false);
                  }}
                  video={vid}
                  play={listenToRow}
                  redo={make}
                  preview={preview}
                />
                {note && <p>{note}</p>}
                {!isSrt && audio && audio.length / R < total * 0.77 && (
                  <p className="warn">
                    Short script for this video. Check for long silent gaps on
                    the timeline.
                  </p>
                )}
                {invalid ? (
                  <p className="warn">{invalid}</p>
                ) : (
                  <label className="check">
                    <input
                      type="checkbox"
                      disabled={!isSrt && mode === "Automatic" && !note}
                      checked={review}
                      onChange={(e) => confirm(e.target.checked)}
                    />
                    {!isSrt && mode === "Automatic" && !note
                      ? "Analyze the video first, then review estimated timings."
                      : "I reviewed the timing and checked for missed words or long gaps."}
                  </label>
                )}
              </>
            )}
            <div className="export row wrap">
              <div>
                <strong>Export settings</strong>
                <small>MP4 · AAC audio</small>
              </div>
              <select
                aria-label="Export quality"
                value={quality}
                onChange={(e) => {
                  setQuality(e.target.value);
                  invalidate();
                }}
              >
                {["Original", "Balanced", "Compressed"].map((x) => (
                  <option
                    key={x}
                    disabled={video && !video.options[x].enabled}
                    value={x}
                  >
                    {x} quality
                    {video && !video.options[x].enabled ? " (unsupported)" : ""}
                  </option>
                ))}
              </select>
              <span className="spacer" />
              <button
                className="primary"
                disabled={
                  !ready || blocked || !!invalid || !review || !opt?.enabled
                }
                onClick={exportVideo}
              >
                <Film /> Generate Synchronized Video
              </button>
            </div>
            {video && (
              <p>
                {opt.width} × {opt.height} · Estimated{" "}
                {size(
                  (opt.rate ? (opt.rate * total) / 8 : video.videoBytes) +
                    audioBytes,
                )}{" "}
                including ~{size(audioBytes)} audio.{" "}
                {opt.rate
                  ? "Re-encoding can reduce detail or increase size."
                  : "Source audio and container overhead may change the estimate."}{" "}
                {Object.values(video.options).some((x) => !x.enabled) &&
                  "Unavailable choices need compatible browser codecs."}
              </p>
            )}
          </section>
          {result && (
            <section id="result">
              <h2>Completed video</h2>
              <video controls src={output} />
              <p>
                {result.quality} · {result.width} × {result.height} ·{" "}
                {clock(result.duration)} · {size(result.blob.size)} · Video and
                AAC tracks verified
              </p>
              <div className="row wrap">
                <input
                  aria-label="Output filename"
                  value={name}
                  onChange={(e) => rename(e.target.value)}
                />
                <button
                  className="primary"
                  type="button"
                  disabled={saving}
                  onClick={() => download("mp4")}
                >
                  <Download /> Download MP4
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => download("wav")}
                >
                  Download narration WAV
                </button>
                <button onClick={() => location.reload()}>New project</button>
              </div>
            </section>
          )}
        </fieldset>
        <details className="device">
          <summary>Device &amp; privacy</summary>
          <p>{device}</p>
          <p>
            Only application files and AI assets are cached. Download your work
            before resetting or closing this tab. Review all speech before
            sharing and disclose AI narration. Escape stops playback.
          </p>
        </details>
        <footer>
          <ShieldCheck /> Processed on this device. First download about{" "}
          {tamil ? "94 MB" : "158 MB"}. <span className="spacer" />{" "}
          {tamil ? "Piper Tamil · Jeyaram-K" : "Pocket TTS · Kyutai / vlapky"} ·{" "}
          <a href="/credits.txt" target="_blank">
            Credits
          </a>
        </footer>
        {!busy && !error && currentNotice && (
          <div
            className="toast save-notice"
            role={notice.error ? "alert" : "status"}
          >
            <div>
              <span className={notice.error ? "warn" : ""}>
                {notice.message}
              </span>
              {notice.retry && (
                <button
                  type="button"
                  onClick={() => download(notice.format, true)}
                >
                  Use browser download
                </button>
              )}
              {notice.help && (
                <div className="save-help">
                  {window.self !== window.top && (
                    <button
                      type="button"
                      onClick={() => {
                        const issue = openSaveTab(notice.blob, notice.fileName);
                        if (issue)
                          setNotice({ ...notice, error: true, message: issue });
                        else setNotice(null);
                      }}
                    >
                      Open file in a new tab
                    </button>
                  )}
                  <small>
                    If nothing starts, right-click the filename and choose “Save
                    link as…”
                  </small>
                  <a
                    href={notice.format === "wav" ? voiceURL : output}
                    download={notice.fileName}
                  >
                    {notice.fileName}
                  </a>
                </div>
              )}
            </div>
            <button
              type="button"
              aria-label="Dismiss save message"
              onClick={() => setNotice(null)}
            >
              <X />
            </button>
          </div>
        )}
        {busy || error ? (
          <div className={"toast " + (error ? "warn" : "")} role="status">
            {busy ? (
              <>
                <LoaderCircle className="spin" />
                <div>
                  {busy} · {clock(elapsed)}
                  {progress && (
                    <div className="batch-progress">
                      <progress
                        aria-label="Caption progress"
                        value={progress.total - progress.remaining}
                        max={progress.total}
                      />
                      {progress.generated} generated · {progress.failed} failed
                      · {progress.remaining} remaining
                    </div>
                  )}
                </div>
                <button onClick={cancel}>Cancel</button>
              </>
            ) : (
              <>
                {error}
                <button onClick={() => warn("")}>
                  <X />
                </button>
              </>
            )}
          </div>
        ) : null}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
