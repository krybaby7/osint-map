import { useDeferredValue, useEffect, useState } from "react";
import { ArrowLeft, LibraryBig, Network, Radar, SearchX } from "lucide-react";
import { Link } from "react-router-dom";
import MediaFilters from "../components/media/MediaFilters";
import OutletCard from "../components/media/OutletCard";
import {
  FILTER_DEFAULTS,
  formatRegionLabel,
  normalizeIndependenceLevel,
} from "../components/media/mediaUtils";
import { supabase } from "../lib/supabase";

const OUTLET_LIST_SELECT = [
  "name",
  "slug",
  "country",
  "region",
  "outlet_type",
  "ownership_type",
  "owner_name",
  "lens",
  "color",
  "editorial_independence",
  "independence_score",
  "state_tier",
  "mbfc_rating",
  "mbfc_factual",
  "domains",
].join(", ");

export default function MediaLibrary() {
  const [outlets, setOutlets] = useState([]);
  const [searchValue, setSearchValue] = useState("");
  const [filters, setFilters] = useState(FILTER_DEFAULTS);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const deferredSearchValue = useDeferredValue(searchValue.trim().toLowerCase());

  useEffect(() => {
    let isActive = true;

    const loadOutlets = async () => {
      setIsLoading(true);
      setErrorMessage("");

      const { data, error } = await supabase
        .from("media_outlets")
        .select(OUTLET_LIST_SELECT)
        .order("name");

      if (!isActive) return;

      if (error) {
        console.error("Failed to load media outlets:", error);
        setErrorMessage(error.message || "Failed to load the media registry.");
        setOutlets([]);
        setIsLoading(false);
        return;
      }

      setOutlets(Array.isArray(data) ? data : []);
      setIsLoading(false);
    };

    loadOutlets();

    return () => {
      isActive = false;
    };
  }, []);

  const filteredOutlets = outlets.filter((outlet) => {
    const searchableFields = [outlet.name, outlet.owner_name, outlet.country]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    const matchesSearch = !deferredSearchValue || searchableFields.includes(deferredSearchValue);
    const matchesRegion = !filters.region || outlet.region === filters.region;
    const matchesLens = !filters.lens || outlet.lens === filters.lens;
    const matchesOwnershipType = !filters.ownershipType || outlet.ownership_type === filters.ownershipType;

    const normalizedStateTier = outlet.state_tier === null || outlet.state_tier === undefined
      ? "not_state"
      : String(outlet.state_tier);
    const matchesStateTier = !filters.stateTier || normalizedStateTier === filters.stateTier;

    const normalizedIndependence = normalizeIndependenceLevel(outlet.editorial_independence);
    const matchesIndependence =
      !filters.editorialIndependence || normalizedIndependence === filters.editorialIndependence;

    return (
      matchesSearch &&
      matchesRegion &&
      matchesLens &&
      matchesOwnershipType &&
      matchesStateTier &&
      matchesIndependence
    );
  });

  const activeFilterCount = Object.values(filters).filter(Boolean).length + (searchValue.trim() ? 1 : 0);
  const trackedLensCount = new Set(outlets.map((outlet) => outlet.lens).filter(Boolean)).size;
  const stateLinkedCount = outlets.filter((outlet) => outlet.state_tier !== null && outlet.state_tier !== undefined).length;

  const handleFilterChange = (key, value) => {
    setFilters((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const handleResetFilters = () => {
    setSearchValue("");
    setFilters(FILTER_DEFAULTS);
  };

  return (
    <div className="media-page">
      <header className="media-topbar">
        <div className="media-topbar__title">
          <span className="media-kicker">Ownership Registry</span>
          <h1>Media Library</h1>
          <p>Track who owns the outlet, how it is funded, and how independent the newsroom appears to be.</p>
        </div>

        <div className="media-topbar__actions">
          <Link className="media-button media-button--ghost" to="/">
            <ArrowLeft size={16} />
            Back to Dashboard
          </Link>
          <button
            className="media-button media-button--secondary"
            disabled
            title="Ownership map routing will be added in a follow-up step."
            type="button"
          >
            <Network size={16} />
            View Ownership Map
          </button>
        </div>
      </header>

      <main className="media-shell">
        <section className="media-hero">
          <article className="media-panel media-hero__copy">
            <span className="media-kicker">Directory View</span>
            <h2>Searchable outlet index for the OSINT Map frontend</h2>
            <p>
              The registry combines ownership, lens, editorial independence, and credibility metadata so you can move
              from the map into outlet-level context without leaving the app.
            </p>
            <div className="media-hero__highlights">
              <span className="media-pill media-pill--subtle">
                <LibraryBig size={14} />
                Showing {filteredOutlets.length} of {outlets.length} outlets
              </span>
              <span className="media-pill media-pill--subtle">
                <Radar size={14} />
                {activeFilterCount} active filters
              </span>
              {filters.region ? <span className="media-pill media-pill--subtle">{formatRegionLabel(filters.region)}</span> : null}
            </div>
          </article>

          <aside className="media-stat-grid">
            <article className="media-panel media-stat-card">
              <span>Registry</span>
              <strong>{outlets.length}</strong>
              <small>Tracked outlets</small>
            </article>
            <article className="media-panel media-stat-card">
              <span>Lenses</span>
              <strong>{trackedLensCount}</strong>
              <small>Active narrative groupings</small>
            </article>
            <article className="media-panel media-stat-card">
              <span>State-linked</span>
              <strong>{stateLinkedCount}</strong>
              <small>Outlets with state tiers</small>
            </article>
          </aside>
        </section>

        <MediaFilters
          filters={filters}
          onFilterChange={handleFilterChange}
          onReset={handleResetFilters}
          onSearchChange={setSearchValue}
          searchValue={searchValue}
        />

        <div className="media-results-bar">
          <span>Showing {filteredOutlets.length} of {outlets.length} outlets</span>
          {activeFilterCount > 0 ? <span>{activeFilterCount} filters applied</span> : <span>No filters applied</span>}
        </div>

        {isLoading ? (
          <section className="media-panel media-empty-state">
            <LibraryBig size={24} />
            <h3>Loading outlet registry</h3>
            <p>Fetching the full media outlet list from Supabase.</p>
          </section>
        ) : null}

        {!isLoading && errorMessage ? (
          <section className="media-panel media-empty-state">
            <SearchX size={24} />
            <h3>Unable to load media outlets</h3>
            <p>{errorMessage}</p>
          </section>
        ) : null}

        {!isLoading && !errorMessage && filteredOutlets.length === 0 ? (
          <section className="media-panel media-empty-state">
            <SearchX size={24} />
            <h3>No outlets match the current filters</h3>
            <p>Try loosening the search term or resetting the filters to see the full directory again.</p>
            <button className="media-button media-button--ghost" onClick={handleResetFilters} type="button">
              Clear search and filters
            </button>
          </section>
        ) : null}

        {!isLoading && !errorMessage && filteredOutlets.length > 0 ? (
          <section className="media-grid">
            {filteredOutlets.map((outlet) => (
              <OutletCard key={outlet.slug} outlet={outlet} />
            ))}
          </section>
        ) : null}
      </main>
    </div>
  );
}
