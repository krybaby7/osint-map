import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  CircleDollarSign,
  ExternalLink,
  Globe2,
  Landmark,
  Network,
  Newspaper,
  Shield,
  ShieldAlert,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import DetailSection from "../components/media/DetailSection";
import ScoreBar from "../components/media/ScoreBar";
import {
  buildCanonicalOwnershipChain,
  formatBooleanState,
  formatLensLabel,
  formatOwnershipTypeLabel,
  formatRegionLabel,
  formatRsfClass,
  formatToken,
  getFlagEmoji,
  getLensColor,
  getStateTierTone,
  hasContent,
  toNumeric,
} from "../components/media/mediaUtils";
import { supabase } from "../lib/supabase";

const EDGE_SELECT = `
  id,
  source_owner_id,
  target_owner_id,
  target_outlet_id,
  stake,
  stake_pct,
  acquired_date,
  acquisition_price,
  notes,
  is_current,
  source_owner:media_owners!source_owner_id(*),
  target_owner:media_owners!target_owner_id(*)
`;

function dedupeBy(items, getKey) {
  const seen = new Set();

  return items.filter((item) => {
    const key = getKey(item);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function buildOwnershipPaths(directEdges, parentEdges) {
  const upstreamEdgesByTargetId = new Map();

  parentEdges.forEach((edge) => {
    if (!edge.target_owner_id || !edge.source_owner) return;

    const entries = upstreamEdgesByTargetId.get(edge.target_owner_id) || [];
    entries.push(edge);
    upstreamEdgesByTargetId.set(edge.target_owner_id, entries);
  });

  const walk = (owner, visited = new Set(), depth = 0) => {
    if (!owner?.id || visited.has(owner.id) || depth >= 4) {
      return owner ? [[owner]] : [];
    }

    const upstreamEdges = upstreamEdgesByTargetId.get(owner.id) || [];
    if (upstreamEdges.length === 0) {
      return [[owner]];
    }

    const nextVisited = new Set(visited);
    nextVisited.add(owner.id);

    return upstreamEdges.flatMap((edge) => {
      const sourceOwner = edge.source_owner;
      if (!sourceOwner) return [[owner]];
      return walk(sourceOwner, nextVisited, depth + 1).map((path) => [owner, ...path]);
    });
  };

  const allPaths = directEdges.flatMap((edge) => {
    if (!edge.source_owner) return [];
    return walk(edge.source_owner).map((owners) => ({ directEdge: edge, owners }));
  });

  return dedupeBy(allPaths, (path) => path.owners.map((owner) => owner?.id || owner?.name).join("::"));
}

function formatStake(edge) {
  const numericPct = toNumeric(edge?.stake_pct);
  if (numericPct !== null) {
    return `${Math.round(numericPct)}%`;
  }

  return edge?.stake ? formatToken(edge.stake) : "Recorded link";
}

function getBiasNeedlePosition(biasValue) {
  const numericBias = toNumeric(biasValue);
  if (numericBias === null) return 50;
  const clamped = Math.max(-42, Math.min(42, numericBias));
  return ((clamped + 42) / 84) * 100;
}

function RelationshipList({ edges }) {
  if (edges.length === 0) {
    return <p className="media-subdued">No structured ownership edges are recorded for this outlet yet.</p>;
  }

  return (
    <div className="media-relationship-list">
      {edges.map((edge) => {
        const targetLabel = edge.target_owner?.name || "Outlet";

        return (
          <article className="media-relationship-item" key={edge.id}>
            <div>
              <strong>{edge.source_owner?.name || "Unknown owner"}</strong>
              <p>
                {edge.target_owner ? `Controls ${targetLabel}` : "Directly linked to this outlet"}
              </p>
            </div>
            <div className="media-relationship-item__meta">
              <span className="media-pill media-pill--subtle">{formatStake(edge)}</span>
              {edge.notes ? <span>{edge.notes}</span> : null}
            </div>
          </article>
        );
      })}
    </div>
  );
}

export default function OutletDetail() {
  const { slug } = useParams();
  const [outlet, setOutlet] = useState(null);
  const [directEdges, setDirectEdges] = useState([]);
  const [upstreamEdges, setUpstreamEdges] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [fatalError, setFatalError] = useState("");
  const [warningMessage, setWarningMessage] = useState("");

  useEffect(() => {
    let isActive = true;

    const loadOutlet = async () => {
      setIsLoading(true);
      setFatalError("");
      setWarningMessage("");
      setOutlet(null);
      setDirectEdges([]);
      setUpstreamEdges([]);

      const { data: outletData, error: outletError } = await supabase
        .from("media_outlets")
        .select("*")
        .eq("slug", slug)
        .single();

      if (!isActive) return;

      if (outletError || !outletData) {
        console.error("Failed to load outlet:", outletError);
        setFatalError(outletError?.message || "The requested outlet could not be found.");
        setIsLoading(false);
        return;
      }

      setOutlet(outletData);

      const { data: directEdgeData, error: directEdgeError } = await supabase
        .from("ownership_edges")
        .select(EDGE_SELECT)
        .eq("target_outlet_id", outletData.id);

      if (!isActive) return;

      if (directEdgeError) {
        console.error("Failed to load direct ownership edges:", directEdgeError);
        setWarningMessage("Ownership edge data is partially unavailable right now.");
        setIsLoading(false);
        return;
      }

      const filteredDirectEdges = dedupeBy(
        (directEdgeData || []).filter((edge) => edge.is_current !== false),
        (edge) => edge.id,
      );

      setDirectEdges(filteredDirectEdges);

      const seenOwnerIds = new Set(filteredDirectEdges.map((edge) => edge.source_owner_id).filter(Boolean));
      const collectedUpstreamEdges = [];
      let frontier = [...seenOwnerIds];

      for (let depth = 0; depth < 4 && frontier.length > 0; depth += 1) {
        const { data: parentEdgeData, error: parentEdgeError } = await supabase
          .from("ownership_edges")
          .select(EDGE_SELECT)
          .in("target_owner_id", frontier);

        if (parentEdgeError) {
          console.error("Failed to load upstream ownership edges:", parentEdgeError);
          setWarningMessage("Ownership chain evidence could not be fully expanded.");
          break;
        }

        const currentEdges = dedupeBy(
          (parentEdgeData || []).filter((edge) => edge.is_current !== false),
          (edge) => edge.id,
        );

        collectedUpstreamEdges.push(...currentEdges);

        const nextFrontier = [];
        currentEdges.forEach((edge) => {
          if (edge.source_owner_id && !seenOwnerIds.has(edge.source_owner_id)) {
            seenOwnerIds.add(edge.source_owner_id);
            nextFrontier.push(edge.source_owner_id);
          }
        });

        frontier = nextFrontier;
      }

      if (!isActive) return;

      setUpstreamEdges(dedupeBy(collectedUpstreamEdges, (edge) => edge.id));
      setIsLoading(false);
    };

    loadOutlet();

    return () => {
      isActive = false;
    };
  }, [slug]);

  const canonicalChain = buildCanonicalOwnershipChain(outlet);
  const ownershipPaths = buildOwnershipPaths(directEdges, upstreamEdges);
  const relationshipRows = dedupeBy([...directEdges, ...upstreamEdges], (edge) => edge.id);
  const flagEmoji = getFlagEmoji(outlet?.country);
  const accentColor = getLensColor(outlet?.lens, outlet?.color);
  const stateTierTone = getStateTierTone(outlet?.state_tier);
  const adFontesReliability = toNumeric(outlet?.ad_fontes_reliability);
  const adFontesBias = toNumeric(outlet?.ad_fontes_bias);
  const domains = Array.isArray(outlet?.domains) ? outlet.domains : [];

  if (isLoading) {
    return (
      <div className="media-page">
        <header className="media-topbar">
          <div className="media-topbar__title">
            <span className="media-kicker">Outlet Profile</span>
            <h1>Loading outlet</h1>
            <p>Fetching the outlet profile and ownership graph.</p>
          </div>
        </header>
        <main className="media-shell">
          <section className="media-panel media-empty-state">
            <Building2 size={24} />
            <h3>Loading outlet profile</h3>
            <p>Pulling the full record and ownership chain from Supabase.</p>
          </section>
        </main>
      </div>
    );
  }

  if (fatalError) {
    return (
      <div className="media-page">
        <header className="media-topbar">
          <div className="media-topbar__title">
            <span className="media-kicker">Outlet Profile</span>
            <h1>Outlet unavailable</h1>
            <p>The requested registry record could not be loaded.</p>
          </div>
          <div className="media-topbar__actions">
            <Link className="media-button media-button--ghost" to="/media-library">
              <ArrowLeft size={16} />
              Back to Media Library
            </Link>
          </div>
        </header>
        <main className="media-shell">
          <section className="media-panel media-empty-state">
            <ShieldAlert size={24} />
            <h3>Unable to load this outlet</h3>
            <p>{fatalError}</p>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="media-page">
      <header className="media-topbar">
        <div className="media-topbar__title">
          <span className="media-kicker">Outlet Profile</span>
          <h1>{outlet.name}</h1>
          <p>Ownership, editorial positioning, and credibility details for this outlet.</p>
        </div>

        <div className="media-topbar__actions">
          <Link className="media-button media-button--ghost" to="/media-library">
            <ArrowLeft size={16} />
            Back to Media Library
          </Link>
          <button
            className="media-button media-button--secondary"
            disabled
            title="Ownership map integration will be wired after the diagram page is added."
            type="button"
          >
            <ExternalLink size={16} />
            View in Ownership Map
          </button>
        </div>
      </header>

      <main className="media-shell media-shell--detail">
        {warningMessage ? <div className="media-warning-banner">{warningMessage}</div> : null}

        <section className="media-panel media-detail-hero" style={{ "--media-accent": accentColor }}>
          <div className="media-detail-hero__main">
            <span className="media-kicker">Registry Record</span>
            <h2>{outlet.name}</h2>
            <div className="media-detail-meta">
              {outlet.lens ? (
                <span className="media-pill media-pill--accent" style={{ borderColor: `${accentColor}66`, color: accentColor }}>
                  <span className="media-pill__dot" style={{ background: accentColor }} />
                  {formatLensLabel(outlet.lens)}
                </span>
              ) : null}
              {outlet.ownership_type ? (
                <span className="media-pill media-pill--subtle">{formatOwnershipTypeLabel(outlet.ownership_type)}</span>
              ) : null}
              {outlet.outlet_type ? <span className="media-pill media-pill--subtle">{formatToken(outlet.outlet_type)}</span> : null}
              {outlet.mbfc_rating ? <span className="media-pill media-pill--subtle">MBFC: {outlet.mbfc_rating}</span> : null}
            </div>
            <p className="media-detail-summary">
              {outlet.owner_description || outlet.known_bias || "No summary has been recorded for this outlet yet."}
            </p>
            {domains.length > 0 ? (
              <div className="media-domain-list">
                {domains.map((domain) => (
                  <span className="media-domain-pill" key={domain}>
                    {domain}
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          <aside className="media-detail-hero__aside">
            <div className="media-quick-facts">
              <div className="media-quick-fact">
                <Globe2 size={16} />
                <div>
                  <span>Country</span>
                  <strong>{flagEmoji ? `${flagEmoji} ${outlet.country}` : outlet.country || "Not recorded"}</strong>
                </div>
              </div>
              <div className="media-quick-fact">
                <Landmark size={16} />
                <div>
                  <span>Region</span>
                  <strong>{outlet.region ? formatRegionLabel(outlet.region) : "Not recorded"}</strong>
                </div>
              </div>
              <div className="media-quick-fact">
                <ShieldAlert size={16} />
                <div>
                  <span>State tier</span>
                  <strong>{outlet.state_tier ? `Tier ${outlet.state_tier}` : "Not state-affiliated"}</strong>
                </div>
              </div>
            </div>
            <ScoreBar label="Independence score" value={outlet.independence_score} />
          </aside>
        </section>

        <div className="media-detail-stack">
          <DetailSection
            action={
              outlet.state_tier ? (
                <span
                  className="media-pill"
                  style={{
                    borderColor: `${stateTierTone.color}55`,
                    background: stateTierTone.background,
                    color: stateTierTone.color,
                  }}
                >
                  <ShieldAlert size={13} />
                  {stateTierTone.label}
                </span>
              ) : null
            }
            icon={Building2}
            subtitle="Direct owner, parent company, and upstream control evidence from the ownership graph."
            title="Ownership Chain"
          >
            {canonicalChain.length > 0 ? (
              <div className="media-chain-grid">
                {canonicalChain.map((node) => (
                  <article className="media-chain-node" key={node.label}>
                    <span className="media-chain-node__label">{node.label}</span>
                    <strong className="media-chain-node__value">{node.value}</strong>
                  </article>
                ))}
              </div>
            ) : (
              <p className="media-subdued">No canonical ownership chain is recorded on the outlet row yet.</p>
            )}

            {ownershipPaths.length > 0 ? (
              <div className="media-path-list">
                {ownershipPaths.map((path, index) => (
                  <article className="media-path-card" key={`${path.directEdge.id}-${index}`}>
                    <div className="media-path-card__line">
                      {path.owners.map((owner, ownerIndex) => (
                        <span className="media-path-segment" key={`${owner.id || owner.name}-${ownerIndex}`}>
                          <span className="media-path-owner">{owner.name}</span>
                          {ownerIndex < path.owners.length - 1 ? <span className="media-path-arrow">&rarr;</span> : null}
                        </span>
                      ))}
                    </div>
                    <div className="media-path-card__meta">
                      <span className="media-pill media-pill--subtle">{formatStake(path.directEdge)}</span>
                      {path.directEdge.notes ? <span>{path.directEdge.notes}</span> : null}
                    </div>
                  </article>
                ))}
              </div>
            ) : null}

            <RelationshipList edges={relationshipRows} />
          </DetailSection>

          <DetailSection icon={CircleDollarSign} subtitle="Revenue model, estimated scale, and dependencies." title="Financial Model">
            <div className="media-facts-grid">
              <article className="media-fact-card">
                <h3>Primary revenue</h3>
                <p>{outlet.primary_revenue || outlet.funding_source || "Not recorded"}</p>
              </article>
              <article className="media-fact-card">
                <h3>Estimated annual revenue</h3>
                <p>{outlet.est_annual_revenue || "Not recorded"}</p>
              </article>
              <article className="media-fact-card">
                <h3>Dependencies</h3>
                <p>{outlet.financial_dependencies || "Not recorded"}</p>
              </article>
            </div>
          </DetailSection>

          <DetailSection icon={Newspaper} subtitle="External ratings, self-description, and observed editorial patterns." title="Editorial Positioning">
            <div className="media-rating-grid">
              <article className="media-rating-card">
                <span>MBFC</span>
                <strong>{outlet.mbfc_rating || "Unrated"}</strong>
                <p>{outlet.mbfc_factual || "No factuality score recorded."}</p>
              </article>
              <article className="media-rating-card">
                <span>AllSides</span>
                <strong>{outlet.allsides_rating || "Unrated"}</strong>
                <p>{outlet.known_bias || "No AllSides commentary recorded."}</p>
              </article>
              <article className="media-rating-card">
                <span>Ad Fontes reliability</span>
                <strong>{adFontesReliability !== null ? adFontesReliability.toFixed(1) : "N/A"}</strong>
                <div className="media-mini-bar">
                  <div
                    className="media-mini-bar__fill"
                    style={{ width: `${adFontesReliability !== null ? Math.max(0, Math.min(100, (adFontesReliability / 64) * 100)) : 0}%` }}
                  />
                </div>
                <p>{adFontesReliability !== null ? "Reliability is plotted on a 0 to 64 scale." : "No Ad Fontes reliability score recorded."}</p>
              </article>
              <article className="media-rating-card">
                <span>Ad Fontes bias</span>
                <strong>{adFontesBias !== null ? adFontesBias.toFixed(1) : "N/A"}</strong>
                <div className="media-bias-scale">
                  <div className="media-bias-scale__track" />
                  <div className="media-bias-scale__needle" style={{ left: `${getBiasNeedlePosition(adFontesBias)}%` }} />
                </div>
                <p>{adFontesBias !== null ? "Bias marker is centered between left and right tilt." : "No Ad Fontes bias score recorded."}</p>
              </article>
            </div>

            <div className="media-copy-grid">
              <article className="media-copy-card">
                <h3>Self-described mission</h3>
                <p>{outlet.self_described_mission || "Not recorded"}</p>
              </article>
              <article className="media-copy-card">
                <h3>Documented patterns</h3>
                <p>{outlet.editorial_patterns || outlet.known_bias || "Not recorded"}</p>
              </article>
            </div>
          </DetailSection>

          <DetailSection icon={Shield} subtitle="Structural protections, track record, and press freedom context." title="Independence">
            <div className="media-facts-grid">
              <article className="media-fact-card">
                <h3>Editorial independence</h3>
                <p>{outlet.editorial_independence || "Not recorded"}</p>
              </article>
              <article className="media-fact-card">
                <h3>Published against owner</h3>
                <p>{formatBooleanState(outlet.has_published_against_owner)}</p>
              </article>
              <article className="media-fact-card">
                <h3>RSF country rank</h3>
                <p>
                  {hasContent(outlet.rsf_country_rank)
                    ? `#${outlet.rsf_country_rank} - ${formatRsfClass(outlet.rsf_country_class)}`
                    : "Not recorded"}
                </p>
              </article>
            </div>
            <div className="media-copy-grid">
              <article className="media-copy-card">
                <h3>Independence details</h3>
                <p>{outlet.independence_details || "Not recorded"}</p>
              </article>
              <article className="media-copy-card">
                <h3>Regulatory body</h3>
                <p>{outlet.regulatory_body || "Not recorded"}</p>
              </article>
            </div>
          </DetailSection>

          {outlet.state_tier ? (
            <DetailSection icon={ShieldAlert} subtitle="Recorded degree of state control or alignment." title="State Tier">
              <div className="media-facts-grid">
                <article className="media-fact-card">
                  <h3>Tier classification</h3>
                  <p style={{ color: stateTierTone.color }}>Tier {outlet.state_tier}</p>
                </article>
                <article className="media-fact-card">
                  <h3>Evidence</h3>
                  <p>{outlet.state_tier_evidence || "No explanatory note recorded."}</p>
                </article>
                <article className="media-fact-card">
                  <h3>Ownership context</h3>
                  <p>{outlet.ultimate_owner || outlet.owner_name || "Not recorded"}</p>
                </article>
              </div>
            </DetailSection>
          ) : null}

          <DetailSection icon={BadgeCheck} subtitle="Awards, scandals, and correction or fact-check signals." title="Credibility">
            <div className="media-copy-grid">
              <article className="media-copy-card">
                <h3>Major awards</h3>
                <p>{outlet.major_awards || "Not recorded"}</p>
              </article>
              <article className="media-copy-card">
                <h3>Major scandals</h3>
                <p>{outlet.major_scandals || "Not recorded"}</p>
              </article>
              <article className="media-copy-card">
                <h3>Fact-check record</h3>
                <p>{outlet.fact_check_record || "Not recorded"}</p>
              </article>
            </div>
          </DetailSection>

          <DetailSection icon={Network} subtitle="Political, corporate, and cross-ownership relationships recorded in the registry." title="Connections">
            <div className="media-copy-grid">
              <article className="media-copy-card">
                <h3>Political affiliations</h3>
                <p>{outlet.political_affiliations || "Not recorded"}</p>
              </article>
              <article className="media-copy-card">
                <h3>Corporate affiliations</h3>
                <p>{outlet.corporate_affiliations || "Not recorded"}</p>
              </article>
              <article className="media-copy-card">
                <h3>Cross-ownership notes</h3>
                <p>{outlet.cross_ownership_notes || "Not recorded"}</p>
              </article>
            </div>
          </DetailSection>
        </div>
      </main>
    </div>
  );
}
