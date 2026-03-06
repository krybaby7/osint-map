import logging
from gdelt_fetch import fetch_gdelt_geo
import datetime

logger = logging.getLogger(__name__)

THEME_KEYWORDS = {
    "military_security": [
        "strike", "attack", "bomb", "missile", "drone", "military", "troops", "deploy", 
        "intercept", "defense", "offensive", "war", "combat", "weapon", "raid", 
        "airstrike", "kill", "soldier", "operation", "ceasefire", "proxy", "militia", 
        "hezbollah", "houthi", "hamas", "irgc", "idf"
    ],
    "diplomatic_political": [
        "diplomat", "negotiat", "sanction", "agreement", "treaty", "summit", 
        "ambassador", "foreign minister", "UN", "united nations", "resolution", 
        "condemn", "alliance", "peace", "talks", "election", "parliament", "government", "political"
    ],
    "economic_financial": [
        "oil", "gas", "energy", "trade", "economy", "market", "price", "crude", 
        "export", "tariff", "inflation", "currency", "bank", "financial", "pipeline", 
        "opec", "shipping", "port", "blockade"
    ],
    "societal_humanitarian": [
        "civilian", "refugee", "humanitarian", "aid", "crisis", "displace", "protest", 
        "casualt", "death toll", "hospital", "infrastructure", "water", "food", "evacuate"
    ],
    "informational_narrative": [
        "propaganda", "media", "claim", "deny", "statement", "narrative", "disinformation", 
        "announce", "threat", "warn", "rhetoric", "accuse", "blame"
    ],
}

REGION_KEYWORDS = {
    "iran": ["iran", "tehran", "irgc", "khamenei", "isfahan", "natanz", "fordow", "persian"],
    "israel": ["israel", "idf", "tel aviv", "jerusalem", "netanyahu", "gaza", "negev", "dimona"],
    "lebanon": ["lebanon", "beirut", "hezbollah", "lebanese"],
    "syria": ["syria", "damascus", "assad", "syrian"],
    "yemen": ["yemen", "houthi", "sanaa", "aden"],
    "iraq": ["iraq", "baghdad", "iraqi"],
    "russia": ["russia", "moscow", "putin", "kremlin", "russian"],
    "ukraine": ["ukraine", "kyiv", "zelensky", "ukrainian", "donbas", "crimea"],
}

def classify_region(title: str) -> str:
    title_lower = title.lower()
    scores = {}
    for region, keywords in REGION_KEYWORDS.items():
        scores[region] = sum(1 for kw in keywords if kw in title_lower)
    best = max(scores, key=scores.get)
    if scores[best] == 0:
        return "middle_east"
    return best

def classify_theme(title: str) -> str:
    title_lower = title.lower()
    scores = {}
    for theme, keywords in THEME_KEYWORDS.items():
        scores[theme] = sum(1 for kw in keywords if kw in title_lower)
    best = max(scores, key=scores.get)
    if scores[best] == 0:
        return "informational_narrative"
    return best

def extract_actors(events: list) -> list:
    known_actors = ["Iran", "IRGC", "United States", "US", "USA", "Israel", "IDF", "Hezbollah", "Houthi", "Hamas"]
    found = set()
    all_text = " ".join(e.get("title", "") for e in events).lower()
    for actor in known_actors:
        if actor.lower() in all_text:
            found.add(actor)
    return list(found)

def stage_0_cluster_articles(state: dict) -> dict:
    logger.info("Stage 1: Classification & Clustering")
    raw_events = state.get("raw_events")
    if not raw_events:
        raw_events = fetch_gdelt_geo()
        if not raw_events:
            return {"clusters": []}
            
    buckets = {}
    for ev in raw_events:
        title = ev.get("title", "")
        region = classify_region(title)
        theme = classify_theme(title)
        key = (region, theme)
        if key not in buckets:
            buckets[key] = []
        buckets[key].append(ev)
        
    date_str = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d')
    clusters = []
    
    for (region, theme), events in buckets.items():
        if not events: continue
        # Use first event as representative for fast classification
        main_event = events[0]
        
        # Pick best coords
        best_lat, best_lng = main_event.get("lat", 0.0), main_event.get("lng", 0.0)
        
        cluster_id = f"{region}_{theme}_{date_str}"
        clusters.append({
            "cluster_id": cluster_id,
            "headline": main_event.get("title", "Unknown Event"),
            "region": region,
            "theme": theme,
            "actors": extract_actors(events),
            "geo": {"lat": best_lat, "lng": best_lng},
            "event_count": len(events),
            # Sources are expected as a list of dicts with title and source_domain/url
            "raw_events": events[:15] # Keep up to 15 raw events per cluster to give to perplexity
        })
        
    # Sort by event_count
    clusters = sorted(clusters, key=lambda x: x["event_count"], reverse=True)[:15]
    logger.info(f"Produced {len(clusters)} clusters.")
    return {"clusters": clusters}
