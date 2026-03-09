import { ArrowUpRight, Building2, Globe2, ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";
import ScoreBar from "./ScoreBar";
import {
  formatLensLabel,
  formatOwnershipTypeLabel,
  formatRegionLabel,
  getFlagEmoji,
  getLensColor,
  getStateTierTone,
} from "./mediaUtils";

export default function OutletCard({ outlet }) {
  const accentColor = getLensColor(outlet.lens, outlet.color);
  const flagEmoji = getFlagEmoji(outlet.country);
  const stateTierTone = getStateTierTone(outlet.state_tier);

  return (
    <Link className="media-card" style={{ "--media-accent": accentColor }} to={`/media-library/${outlet.slug}`}>
      <div className="media-card__header">
        <div className="media-card__eyebrow">
          <Globe2 size={13} />
          <span>{flagEmoji ? `${flagEmoji} ${outlet.country}` : outlet.country || "Country not recorded"}</span>
        </div>
        <ArrowUpRight size={15} />
      </div>

      <div className="media-card__title-wrap">
        <h3 className="media-card__title">{outlet.name}</h3>
        {outlet.region ? <span className="media-pill media-pill--subtle">{formatRegionLabel(outlet.region)}</span> : null}
      </div>

      <div className="media-card__subline">
        <Building2 size={14} />
        <span>{outlet.owner_name || "Owner not recorded"}</span>
      </div>

      <div className="media-card__badges">
        {outlet.lens ? (
          <span className="media-pill media-pill--accent" style={{ borderColor: `${accentColor}66`, color: accentColor }}>
            <span className="media-pill__dot" style={{ background: accentColor }} />
            {formatLensLabel(outlet.lens)}
          </span>
        ) : null}
        {outlet.ownership_type ? (
          <span className="media-pill media-pill--subtle">{formatOwnershipTypeLabel(outlet.ownership_type)}</span>
        ) : null}
        {outlet.mbfc_rating ? <span className="media-pill media-pill--subtle">MBFC: {outlet.mbfc_rating}</span> : null}
      </div>

      <ScoreBar compact label="Independence score" value={outlet.independence_score} />

      <div className="media-card__footer">
        {outlet.state_tier ? (
          <span
            className="media-pill"
            style={{
              borderColor: `${stateTierTone.color}55`,
              background: stateTierTone.background,
              color: stateTierTone.color,
            }}
          >
            <ShieldAlert size={13} />
            Tier {outlet.state_tier}
          </span>
        ) : (
          <span className="media-card__footnote">Not state-affiliated</span>
        )}

        {outlet.mbfc_factual ? <span className="media-card__footnote">{outlet.mbfc_factual}</span> : null}
      </div>
    </Link>
  );
}
