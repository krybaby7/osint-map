import logging
import datetime
from urllib.parse import urlparse
from supabase import create_client, Client
import config

logger = logging.getLogger(__name__)

def get_supabase() -> Client:
    if not config.SUPABASE_URL or not config.SUPABASE_SERVICE_ROLE_KEY:
        raise ValueError("Missing Supabase credentials")
    return create_client(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY)

def get_media_outlets_dict(sb: Client):
    try:
        response = sb.table("media_outlets").select("name, domains, ownership_type, owner_description").execute()
        return response.data or []
    except Exception as e:
        logger.error(f"Error fetching media outlets: {e}")
        return []

def extract_domain(url: str) -> str:
    """Extract clean domain from a URL. e.g. 'https://www.reuters.com/world/...' -> 'reuters.com'"""
    try:
        parsed = urlparse(url)
        host = parsed.hostname or ""
        # Strip www.
        if host.startswith("www."):
            host = host[4:]
        return host.lower()
    except Exception:
        return ""

def match_outlet(source_url: str, source_name: str, outlets: list):
    """Match a source to our media_outlets registry by domain or name."""
    domain = extract_domain(source_url)
    
    # Try domain match first (most reliable)
    if domain:
        for outlet in outlets:
            for registered_domain in outlet.get("domains", []):
                if registered_domain in domain or domain in registered_domain:
                    return outlet
    
    # Try outlet name match (Perplexity often returns "Reuters", "BBC" etc.)
    if source_name:
        source_lower = source_name.lower().strip()
        for outlet in outlets:
            outlet_lower = outlet["name"].lower()
            if outlet_lower in source_lower or source_lower in outlet_lower:
                return outlet
    
    return None

def sanitize_theme(theme: str) -> str:
    valid = ["military_security", "diplomatic_political", "economic_financial", 
             "societal_humanitarian", "informational_narrative"]
    if theme in valid: return theme
    return "informational_narrative"

def stage_5_db_writer(state: dict) -> dict:
    logger.info("Stage 5: DB Writer")
    clusters = state.get("clusters", [])
    if not clusters: return state
    
    sb = get_supabase()
    outlets = get_media_outlets_dict(sb)
    logger.info(f"Loaded {len(outlets)} media outlets for matching")
    
    date_str = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d')
    
    for cluster in clusters:
        theme = sanitize_theme(cluster.get("theme", "informational_narrative"))
        confidence = cluster.get("confidence", "DEVELOPING")
        if confidence not in ["HIGH", "MEDIUM", "LOW", "DEVELOPING"]:
            confidence = "DEVELOPING"
            
        research = cluster.get("perplexity_research", {})
        if not isinstance(research, dict):
            research = {}
            
        cluster_data = {
            "cluster_id": cluster["cluster_id"],
            "title": cluster.get("headline", "Unknown Event"),
            "summary": cluster.get("summary", research.get("what_happened", "")),
            "why_it_matters": research.get("why_it_matters", ""),
            "region": cluster.get("region", "middle_east"),
            "lat": float(cluster["geo"]["lat"]),
            "lng": float(cluster["geo"]["lng"]),
            "category": theme,
            "actors": cluster.get("actors", []),
            "confidence": confidence,
            "event_count": cluster.get("event_count", 1),
            "social_pulse": cluster.get("social_pulse", ""),
            "event_date": date_str
        }
        
        try:
            # Upsert story cluster
            sb.table("story_clusters").upsert(cluster_data, on_conflict="cluster_id").execute()
            logger.info(f"Upserted cluster: {cluster['cluster_id']}")
            
            # Clear old source_articles for this cluster (prevents duplicates on re-runs)
            try:
                sb.table("source_articles").delete().eq("cluster_id", cluster["cluster_id"]).execute()
            except Exception as e:
                logger.warning(f"Failed to clear old source_articles: {e}")
            
            # ── SOURCE ARTICLES: Use Perplexity's researched sources (PRIMARY) ──
            # These have real outlet names like "Reuters", "BBC", "Press TV"
            # that we can match against our media_outlets registry
            pplx_sources = research.get("sources", [])
            sources_written = 0
            
            if pplx_sources and isinstance(pplx_sources, list):
                for src in pplx_sources:
                    if not isinstance(src, dict):
                        continue
                    
                    outlet_name = src.get("outlet", "")
                    article_url = src.get("url", "")
                    article_title = src.get("title", "")
                    
                    if not outlet_name and not article_url:
                        continue
                    
                    # Match against our ownership registry
                    matched = match_outlet(article_url, outlet_name, outlets)
                    
                    # Determine tone based on ownership type and Perplexity's frames
                    tone_summary = "Factual reporting."
                    if matched:
                        ownership = matched.get("ownership_type", "")
                        if any(t in ownership for t in ["western", "independent", "israeli"]):
                            tone_summary = research.get("western_frame", tone_summary)
                        elif any(t in ownership for t in ["iranian", "russian", "chinese"]):
                            tone_summary = research.get("iranian_frame", tone_summary)
                        elif any(t in ownership for t in ["saudi", "qatari", "turkish"]):
                            tone_summary = research.get("regional_frame", tone_summary)
                    
                    article_data = {
                        "cluster_id": cluster["cluster_id"],
                        "outlet_name": matched["name"] if matched else outlet_name,
                        "article_title": article_title,
                        "article_url": article_url,
                        "tone_summary": tone_summary,
                        "sentiment": cluster.get("sentiment", 0.0),
                        "ownership_type": matched["ownership_type"] if matched else "unknown",
                        "owner_description": matched["owner_description"] if matched else "Ownership not yet catalogued"
                    }
                    
                    try:
                        sb.table("source_articles").insert(article_data).execute()
                        sources_written += 1
                    except Exception as e:
                        # Might be duplicate, skip
                        logger.warning(f"Source article insert error: {e}")
            
            # ── FALLBACK: If Perplexity returned no sources, use top GDELT raw events ──
            if sources_written == 0:
                logger.warning(f"No Perplexity sources for {cluster['cluster_id']}, falling back to GDELT raw events")
                for ev in cluster.get("raw_events", [])[:5]:
                    source_url = ev.get("source_url", ev.get("url", ""))
                    title = ev.get("title", "")
                    
                    matched = match_outlet(source_url, "", outlets)
                    
                    article_data = {
                        "cluster_id": cluster["cluster_id"],
                        "outlet_name": matched["name"] if matched else extract_domain(source_url) or "Unknown Source",
                        "article_title": title,
                        "article_url": source_url,
                        "tone_summary": "Original source article.",
                        "sentiment": 0.0,
                        "ownership_type": matched["ownership_type"] if matched else "unknown",
                        "owner_description": matched["owner_description"] if matched else "Ownership not yet catalogued"
                    }
                    
                    try:
                        sb.table("source_articles").insert(article_data).execute()
                        sources_written += 1
                    except Exception as e:
                        logger.warning(f"Fallback source insert error: {e}")
            
            logger.info(f"Wrote {sources_written} source articles for {cluster['cluster_id']}")
                
        except Exception as e:
            logger.error(f"Error saving cluster {cluster['cluster_id']} to DB: {e}")

    return {"clusters": clusters}
