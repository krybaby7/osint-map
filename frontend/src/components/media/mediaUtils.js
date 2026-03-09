export const REGION_OPTIONS = [
  "east_asia",
  "eastern_europe",
  "global_international",
  "latin_america",
  "middle_east_north_africa",
  "north_america",
  "oceania",
  "russia_fsu",
  "south_southeast_asia",
  "sub_saharan_africa",
  "uk_ireland",
  "western_europe",
];

export const LENS_OPTIONS = [
  "western",
  "iranian",
  "russian",
  "chinese",
  "regional_arab",
  "neutral",
  "global_south",
];

export const OWNERSHIP_TYPE_OPTIONS = [
  "independent",
  "trust_owned",
  "cooperative",
  "corporate_private",
  "corporate_public",
  "individual_owned",
  "western_public",
  "western_corporate",
  "public_broadcaster",
  "state_funded",
  "state_affiliated",
  "state_owned",
  "sovereign_fund_owned",
  "chinese_state",
  "iranian_state",
  "iranian_aligned",
  "israeli_aligned",
  "party_organ",
  "turkish_state",
];

export const EDITORIAL_INDEPENDENCE_OPTIONS = ["High", "Medium", "Low", "None"];

export const FILTER_DEFAULTS = {
  region: "",
  lens: "",
  ownershipType: "",
  stateTier: "",
  editorialIndependence: "",
};

const REGION_LABELS = {
  east_asia: "East Asia",
  eastern_europe: "Eastern Europe",
  global_international: "Global / International",
  latin_america: "Latin America",
  middle_east_north_africa: "Middle East / North Africa",
  north_america: "North America",
  oceania: "Oceania",
  russia_fsu: "Russia / Former Soviet Union",
  south_southeast_asia: "South / Southeast Asia",
  sub_saharan_africa: "Sub-Saharan Africa",
  uk_ireland: "UK / Ireland",
  western_europe: "Western Europe",
};

const LENS_LABELS = {
  western: "Western",
  iranian: "Iranian",
  russian: "Russian",
  chinese: "Chinese",
  regional_arab: "Regional Arab",
  neutral: "Neutral",
  global_south: "Global South",
};

const COUNTRY_FLAG_MAP = {
  "argentina": "AR",
  "australia": "AU",
  "austria": "AT",
  "belgium": "BE",
  "brazil": "BR",
  "canada": "CA",
  "chile": "CL",
  "china": "CN",
  "colombia": "CO",
  "czech republic": "CZ",
  "czechia": "CZ",
  "denmark": "DK",
  "egypt": "EG",
  "finland": "FI",
  "france": "FR",
  "germany": "DE",
  "greece": "GR",
  "hong kong": "HK",
  "hungary": "HU",
  "india": "IN",
  "indonesia": "ID",
  "iran": "IR",
  "iraq": "IQ",
  "ireland": "IE",
  "israel": "IL",
  "italy": "IT",
  "japan": "JP",
  "jordan": "JO",
  "lebanon": "LB",
  "malaysia": "MY",
  "mexico": "MX",
  "netherlands": "NL",
  "new zealand": "NZ",
  "nigeria": "NG",
  "norway": "NO",
  "pakistan": "PK",
  "palestine": "PS",
  "philippines": "PH",
  "poland": "PL",
  "portugal": "PT",
  "qatar": "QA",
  "romania": "RO",
  "russia": "RU",
  "russian federation": "RU",
  "saudi arabia": "SA",
  "serbia": "RS",
  "singapore": "SG",
  "south africa": "ZA",
  "south korea": "KR",
  "spain": "ES",
  "sweden": "SE",
  "switzerland": "CH",
  "syria": "SY",
  "taiwan": "TW",
  "thailand": "TH",
  "turkey": "TR",
  "uae": "AE",
  "uk": "GB",
  "ukraine": "UA",
  "united arab emirates": "AE",
  "united kingdom": "GB",
  "united states": "US",
  "usa": "US",
  "viet nam": "VN",
  "vietnam": "VN",
  "yemen": "YE",
};

const LENS_COLORS = {
  chinese: "#ef4444",
  global_south: "#f59e0b",
  iranian: "#22c55e",
  neutral: "#94a3b8",
  regional_arab: "#f97316",
  russian: "#f43f5e",
  western: "#38bdf8",
};

const RSF_LABELS = {
  difficult: "Difficult",
  good: "Good",
  problematic: "Problematic",
  satisfactory: "Satisfactory",
  very_serious: "Very Serious",
};

export function formatToken(value) {
  if (!value) return "Unspecified";

  return String(value)
    .split("_")
    .map((segment) => {
      if (segment.length <= 3) return segment.toUpperCase();
      return `${segment.charAt(0).toUpperCase()}${segment.slice(1)}`;
    })
    .join(" ");
}

export function formatRegionLabel(value) {
  return REGION_LABELS[value] || formatToken(value);
}

export function formatLensLabel(value) {
  return LENS_LABELS[value] || formatToken(value);
}

export function formatOwnershipTypeLabel(value) {
  return formatToken(value);
}

export function getFlagEmoji(country) {
  if (!country) return "";

  const normalizedCountry = String(country).trim().toLowerCase();
  const variants = normalizedCountry
    .split(/[\/,&]/)
    .map((token) => token.trim())
    .filter(Boolean);

  const isoCode = [normalizedCountry, ...variants]
    .map((token) => COUNTRY_FLAG_MAP[token])
    .find(Boolean);

  if (!isoCode) return "";

  return [...isoCode.toUpperCase()]
    .map((character) => String.fromCodePoint(character.charCodeAt(0) + 127397))
    .join("");
}

export function getLensColor(lens, fallbackColor) {
  return fallbackColor || LENS_COLORS[lens] || "#00ff88";
}

export function normalizeIndependenceLevel(value) {
  const normalized = String(value || "").toLowerCase();
  if (normalized.startsWith("high")) return "High";
  if (normalized.startsWith("medium")) return "Medium";
  if (normalized.startsWith("low")) return "Low";
  if (normalized.startsWith("none")) return "None";
  return "";
}

export function getIndependenceScoreColor(score) {
  const numericScore = Number(score);
  if (!Number.isFinite(numericScore)) return "#64748b";
  if (numericScore >= 75) return "#00ff88";
  if (numericScore >= 55) return "#84cc16";
  if (numericScore >= 40) return "#facc15";
  if (numericScore >= 25) return "#f97316";
  return "#ef4444";
}

export function getStateTierTone(stateTier) {
  if (stateTier === 1) {
    return { label: "Tier 1 state control", color: "#ef4444", background: "rgba(239, 68, 68, 0.12)" };
  }

  if (stateTier === 2) {
    return { label: "Tier 2 state-aligned", color: "#f97316", background: "rgba(249, 115, 22, 0.12)" };
  }

  if (stateTier === 3) {
    return { label: "Tier 3 state-linked", color: "#facc15", background: "rgba(250, 204, 21, 0.12)" };
  }

  return { label: "Not state-affiliated", color: "#22c55e", background: "rgba(34, 197, 94, 0.12)" };
}

export function formatBooleanState(value) {
  if (value === true) return "Yes";
  if (value === false) return "No";
  return "Unknown";
}

export function buildCanonicalOwnershipChain(outlet) {
  const chain = [
    { label: "Owner", value: outlet?.owner_name },
    { label: "Parent", value: outlet?.parent_company },
    { label: "Ultimate owner", value: outlet?.ultimate_owner },
  ].filter((entry) => entry.value);

  const seen = new Set();
  return chain.filter((entry) => {
    const key = entry.value.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function formatRsfClass(value) {
  if (!value) return "Not recorded";
  return RSF_LABELS[value] || formatToken(value);
}

export function toNumeric(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

export function hasContent(value) {
  if (typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  return Boolean(String(value || "").trim());
}
