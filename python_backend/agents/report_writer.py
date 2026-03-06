import logging
import json
import datetime
import google.generativeai as genai
from supabase import create_client, Client
import config

logger = logging.getLogger(__name__)

if config.GEMINI_API_KEY:
    genai.configure(api_key=config.GEMINI_API_KEY)
    gemini_model = genai.GenerativeModel('gemini-2.5-flash')

def get_supabase() -> Client:
    if not config.SUPABASE_URL or not config.SUPABASE_SERVICE_ROLE_KEY:
        raise ValueError("Missing Supabase credentials")
    return create_client(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY)

def stage_6_report_writer(state: dict) -> dict:
    logger.info("Stage 6: Daily Report Writer")
    clusters = state.get("clusters", [])
    if not clusters or not config.GEMINI_API_KEY:
        return state
        
    date_str = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d')
    sb = get_supabase()
    
    # Check if we already wrote one today; if so, we can overwrite it since we use upsert
    
    # Gather story summaries
    stories_text = ""
    for c in clusters:
        stories_text += f"- Region: {c.get('region')} | Theme: {c.get('theme')} | Headline: {c.get('headline')} | Summary: {c.get('summary', '')}\\n"

    prompt = f"""You are a master intelligence briefer synthesizing today's news for a top-level commander.
    
    Today's Stories:
    {stories_text}
    
    Generate a JSON object containing the end-of-day summary. Return EXACTLY this structure and ONLY valid JSON:
    {{
        "executive_summary": "1-paragraph synthesis of how the day's events connect globally.",
        "key_developments": [
            {{"title": "Major event title", "implication": "Why it matters in the long run"}}
        ],
        "western_focus": "1-sentence summary of what US/European media emphasized today.",
        "iranian_focus": "1-sentence summary of what Iranian/Axis media emphasized.",
        "regional_focus": "1-sentence summary of what Gulf/Arab media emphasized.",
        "threat_assessment": "1 sentence rating the overall regional temperature (e.g. HIGH ESCALATION RISK, STABILIZING)."
    }}
    """
    
    try:
        response = gemini_model.generate_content(prompt)
        raw = response.text
        clean = raw.replace('```json', '').replace('```', '').strip()
        data = json.loads(clean)
        
        # Calculate most covered region
        region_counts = {}
        for c in clusters:
            r = c.get('region', 'middle_east')
            region_counts[r] = region_counts.get(r, 0) + 1
        most_covered_region = max(region_counts, key=region_counts.get) if region_counts else "Unknown"
        
        report_data = {
            "report_date": date_str,
            "executive_summary": data.get("executive_summary", "Summary unavailable."),
            "key_developments": data.get("key_developments", []),
            "western_focus": data.get("western_focus", ""),
            "iranian_focus": data.get("iranian_focus", ""),
            "regional_focus": data.get("regional_focus", ""),
            "threat_assessment": data.get("threat_assessment", "UNKNOWN"),
            "story_count": len(clusters),
            "most_covered_region": most_covered_region
        }
        
        # Upsert
        sb.table("daily_reports").upsert(report_data, on_conflict="report_date").execute()
        logger.info(f"Daily report saved for {date_str}")
        state["daily_report"] = report_data
        
    except Exception as e:
        logger.error(f"Error generating daily report: {e}")
        
    return state
