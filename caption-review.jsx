import React, { useState } from "react";
import { Check, CircleAlert, Pencil, Play, RefreshCcw } from "lucide-react";

function Caption({ row, index, fit, language, time, onPlay, onEdit, onRetry }) {
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState("");
  const number = index + 1;
  const editing = draft !== null;
  function save() {
    try {
      onEdit(index, draft);
      setDraft(null);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <div className={"caption-item" + (row.failure ? " failed" : "")}>
      <div className="caption-meta">
        <strong>#{number}</strong>
        <span>
          {time(row.start)} – {time(row.end)}
        </span>
        {fit?.speed > 1 && <span>{fit.speed.toFixed(2)}×</span>}
        {fit?.borrowed > 0 && (
          <span>{fit.borrowed.toFixed(2)}s of gap used</span>
        )}
        <span className="caption-state">
          {row.failure ? (
            <>
              <CircleAlert /> Failed
            </>
          ) : (
            <>
              <Check /> Generated
            </>
          )}
        </span>
      </div>
      {editing ? (
        <textarea
          aria-label={"Edit caption " + number}
          lang={language}
          autoFocus
          value={draft}
          rows={3}
          onChange={(e) => {
            setDraft(e.target.value);
            setError("");
          }}
        />
      ) : (
        <p lang={language}>{row.sourceText}</p>
      )}
      {row.failure && (
        <p className="caption-error">
          {row.failure}{" "}
          {row.pcm.length ? "Previous audio kept." : "Silent in preview."}
        </p>
      )}
      {error && (
        <p role="alert" className="caption-error">
          {error}
        </p>
      )}
      <div className="row wrap caption-actions">
        {editing ? (
          <>
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                setError("");
              }}
            >
              Cancel
            </button>
            <button type="button" disabled={!draft.trim()} onClick={save}>
              <RefreshCcw /> Save &amp; regenerate
            </button>
          </>
        ) : (
          <>
            {row.pcm.length > 0 && (
              <button
                type="button"
                aria-label={"Listen to caption " + number}
                onClick={() => onPlay(row)}
              >
                <Play /> {row.failure ? "Listen to previous" : "Listen"}
              </button>
            )}
            <button
              type="button"
              aria-label={"Edit caption " + number}
              onClick={() => setDraft(row.sourceText)}
            >
              <Pencil /> Edit
            </button>
            <button
              type="button"
              aria-label={"Regenerate caption " + number}
              onClick={() => onRetry(index)}
            >
              <RefreshCcw /> Regenerate
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function CaptionReview({ rows, failures, fits, ...actions }) {
  const [showAll, setShowAll] = useState(false);
  const failed = failures.length;
  const indexes = failed && !showAll ? failures : rows.map((_, i) => i);
  return (
    <div className="caption-review">
      <div className="row wrap caption-summary" role="status">
        <strong>
          {rows.length - failed} / {rows.length} generated
        </strong>
        {failed > 0 && (
          <span>
            <CircleAlert /> {failed} failed
          </span>
        )}
      </div>
      {failed > 0 && (
        <div className="row wrap recovery-actions">
          <button
            type="button"
            aria-pressed={!showAll}
            onClick={() => setShowAll(!showAll)}
          >
            {!showAll && <Check />} Show failed only
          </button>
          <button type="button" onClick={() => actions.onRetry("failed")}>
            <RefreshCcw /> Retry all failed
          </button>
        </div>
      )}
      <details key={failed ? "failed" : "complete"} open={failed > 0}>
        <summary>
          {failed && !showAll ? "Failed captions" : "Listen by caption"}
        </summary>
        <div className="caption-list">
          {indexes.map((i) => (
            <Caption
              key={i}
              row={rows[i]}
              index={i}
              fit={fits[i]}
              {...actions}
            />
          ))}
        </div>
      </details>
    </div>
  );
}
