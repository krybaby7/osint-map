import logging
import json
import requests
import time
import config
from requests.exceptions import RequestException

logger = logging.getLogger(__name__)

def call_perplexity_with_retry(prompt: str, max_retries=3) -> dict:
    if not config.PERPLEXITY_API_KEY:
        logger.error("No PERPLEXITY_API_KEY")
        return None
        
    url = "https://api.perplexity.ai/chat/completions"
    headers = {
        "Authorization": f"Bearer {config.PERPLEXITY_API_KEY}",
        "Content-Type": "application/json"
    }
    data = {
        "model": "sonar-pro",
        "messages": [{"role": "user", "content": prompt}]
    }

    for attempt in range(max_retries):
        try:
            res = requests.post(url, json=data, headers=headers, timeout=45)
            if res.status_code == 429:
                sleep_time = (2 ** attempt) * 2
                logger.warning(f"Perplexity Rate limited. Retrying in {sleep_time} seconds...")
                time.sleep(sleep_time)
                continue
            res.raise_for_status()
            raw = res.json()["choices"][0]["message"]["content"]
            
            clean = raw.replace('```json', '').replace('```', '').strip()
            return json.loads(clean)
        except json.JSONDecodeError as e:
            logger.warning(f"Perplexity returned non-JSON: {e}")
            return {"what_happened": raw[:500] if 'raw' in locals() else "Research unavailable", "sources": []}
        except RequestException as e:
            logger.error(f"Perplexity request error: {e}")
            sleep_time = (2 ** attempt) * 2
            time.sleep(sleep_time)
        except Exception as e:
            logger.error(f"Perplexity unexpected error: {e}")
            break
            
    return None

def stage_2_research_events(state: dict) -> dict:
    logger.info("Stage 2: Perplexity Research")
    import concurrent.futures
    clusters = state.get("clusters", [])
    
    def process_cluster(cluster):
        region = cluster.get("region", "")
        theme = cluster.get("theme", "")
        headline = cluster.get("headline", "")
        actors = ", ".join(cluster.get("actors", []))
        
        prompt = f"""Search for the latest news about this event and return ONLY valid JSON (no markdown):

Region: {region}
Topic: {theme.replace('_', ' ')}
Related headline: {headline}
Key actors: {actors}

Return this JSON:
{{
    "what_happened": "2-3 sentence factual summary. Be specific: names, places, numbers, dates.",
    "why_it_matters": "1 sentence a 10-year-old could understand.",
    "sources": [
        {{"outlet": "Reuters", "title": "Article headline", "url": "https://..."}}
    ],
    "western_frame": "1 sentence: how US/European media frames this",
    "iranian_frame": "1 sentence: how Iranian/allied media frames this",
    "regional_frame": "1 sentence: how Arab/regional media frames this"
}}

IMPORTANT: Include 3-6 verified sources from DIFFERENT outlets in the sources array.
"""
        result = call_perplexity_with_retry(prompt)
        if result:
            cluster["perplexity_research"] = result
        else:
            cluster["perplexity_research"] = {
                "what_happened": headline,
                "why_it_matters": "Information currently unavailable due to research error.",
                "sources": []
            }
        return cluster

    # Run in parallel with max 10 workers
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as executor:
        enriched_clusters = list(executor.map(process_cluster, clusters))
        
    return {"clusters": enriched_clusters}
