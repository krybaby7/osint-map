import logging
import datetime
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
        return response.data
    except Exception as e:
        logger.error(f"Error fetching media outlets: {e}")
        return []

def match_outlet(source_domain: str, source_name: str, outlets: list):
    # Try exact domain match
    if source_domain:
        for outlet in outlets:
            for domain in outlet.get("domains", []):
                if domain in source_domain:
                    return outlet
    
    # Try name match
    if source_name:
        for outlet in outlets:
            if outlet["name"].lower() in source_name.lower():
                return outlet
                
    return None

def sanitize_theme(theme: str) -> str:
    valid = ["military_security", "diplomatic_political", "economic_financial", "societal_humanitarian", "informational_narrative"]
    if theme in valid: return theme
    return "informational_narrative"

def stage_5_db_writer(state: dict) -> dict:
    logger.info("Stage 5: DB Writer")
    clusters = state.get("clusters", [])
    if not clusters: return state
    
    sb = get_supabase()
    outlets = get_media_outlets_dict(sb)
    
    # For date parsing
    date_str = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d')
    
    for cluster in clusters:
        # Sanitize data
        theme = sanitize_theme(cluster.get("theme", "informational_narrative"))
        confidence = cluster.get("confidence", "DEVELOPING")
        if confidence not in ["HIGH", "MEDIUM", "LOW", "DEVELOPING"]:
            confidence = "DEVELOPING"
            
        research = cluster.get("perplexity_research", {})
            
        cluster_data = {
            "cluster_id": cluster["cluster_id"],
            "title": cluster["headline"],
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
            
            # Now insert source articles
            for ev in cluster.get("raw_events", []):
                domain = ev.get("source_domain", "")
                name = ev.get("source_name", domain)
                
                matched = match_outlet(domain, name, outlets)
                
                # Assign tone based on frames from perplexity if we know the outlet type
                tone_summary = "Factual reporting."
                if matched:
                    ownership = matched.get("ownership_type", "")
                    if "western" in ownership or ownership == "independent":
                        tone_summary = research.get("western_frame", tone_summary)
                    elif "iranian" in ownership or "russian" in ownership or "chinese" in ownership:
                        tone_summary = research.get("iranian_frame", tone_summary)
                    elif "saudi" in ownership or "qatari" in ownership or "turkish" in ownership:
                        tone_summary = research.get("regional_frame", tone_summary)
                
                article_data = {
                    "cluster_id": cluster["cluster_id"],
                    "outlet_name": matched["name"] if matched else name,
                    "article_title": ev.get("title", ""),
                    "article_url": ev.get("url", ""),
                    "tone_summary": tone_summary,
                    "sentiment": cluster.get("sentiment", 0.0),
                    "ownership_type": matched["ownership_type"] if matched else "unknown",
                    "owner_description": matched["owner_description"] if matched else "Unknown"
                }
                
                # Just insert articles
                sb.table("source_articles").insert(article_data).execute()
                
        except Exception as e:
            logger.error(f"Error saving cluster {cluster['cluster_id']} to DB: {e}")

    return {"clusters": clusters}
