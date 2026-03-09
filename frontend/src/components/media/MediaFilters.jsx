import { RefreshCcw, Search, SlidersHorizontal } from "lucide-react";
import {
  EDITORIAL_INDEPENDENCE_OPTIONS,
  LENS_OPTIONS,
  OWNERSHIP_TYPE_OPTIONS,
  REGION_OPTIONS,
  formatLensLabel,
  formatOwnershipTypeLabel,
  formatRegionLabel,
} from "./mediaUtils";

export default function MediaFilters({ searchValue, onSearchChange, filters, onFilterChange, onReset }) {
  return (
    <section className="media-panel media-filter-panel">
      <div className="media-filter-panel__header">
        <div>
          <span className="media-kicker">Directory Filters</span>
          <h2>Search and narrow the registry</h2>
        </div>
        <button type="button" className="media-button media-button--ghost" onClick={onReset}>
          <RefreshCcw size={16} />
          Reset Filters
        </button>
      </div>

      <div className="media-search">
        <Search size={16} />
        <input
          type="search"
          value={searchValue}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search by outlet, owner, or country"
        />
      </div>

      <div className="media-filters-grid">
        <label className="media-field">
          <span>
            <SlidersHorizontal size={14} /> Region
          </span>
          <select value={filters.region} onChange={(event) => onFilterChange("region", event.target.value)}>
            <option value="">All regions</option>
            {REGION_OPTIONS.map((region) => (
              <option key={region} value={region}>
                {formatRegionLabel(region)}
              </option>
            ))}
          </select>
        </label>

        <label className="media-field">
          <span>Lens</span>
          <select value={filters.lens} onChange={(event) => onFilterChange("lens", event.target.value)}>
            <option value="">All lenses</option>
            {LENS_OPTIONS.map((lens) => (
              <option key={lens} value={lens}>
                {formatLensLabel(lens)}
              </option>
            ))}
          </select>
        </label>

        <label className="media-field">
          <span>Ownership Type</span>
          <select
            value={filters.ownershipType}
            onChange={(event) => onFilterChange("ownershipType", event.target.value)}
          >
            <option value="">All ownership types</option>
            {OWNERSHIP_TYPE_OPTIONS.map((ownershipType) => (
              <option key={ownershipType} value={ownershipType}>
                {formatOwnershipTypeLabel(ownershipType)}
              </option>
            ))}
          </select>
        </label>

        <label className="media-field">
          <span>State Tier</span>
          <select value={filters.stateTier} onChange={(event) => onFilterChange("stateTier", event.target.value)}>
            <option value="">All state tiers</option>
            <option value="1">Tier 1</option>
            <option value="2">Tier 2</option>
            <option value="3">Tier 3</option>
            <option value="not_state">Not state-affiliated</option>
          </select>
        </label>

        <label className="media-field">
          <span>Editorial Independence</span>
          <select
            value={filters.editorialIndependence}
            onChange={(event) => onFilterChange("editorialIndependence", event.target.value)}
          >
            <option value="">All ratings</option>
            {EDITORIAL_INDEPENDENCE_OPTIONS.map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
}
