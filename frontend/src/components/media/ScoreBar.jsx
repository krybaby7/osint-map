import { getIndependenceScoreColor, toNumeric } from "./mediaUtils";

export default function ScoreBar({ value, label, compact = false }) {
  const numericValue = toNumeric(value);
  const width = numericValue === null ? 0 : Math.max(0, Math.min(100, numericValue));
  const displayValue = numericValue === null ? "N/A" : Math.round(numericValue);

  return (
    <div className={`media-score${compact ? " media-score--compact" : ""}`}>
      <div className="media-score__header">
        <span>{label}</span>
        <strong>{displayValue}</strong>
      </div>
      <div className="media-score__track">
        <div
          className="media-score__fill"
          style={{
            width: `${width}%`,
            background: getIndependenceScoreColor(numericValue),
          }}
        />
      </div>
    </div>
  );
}
