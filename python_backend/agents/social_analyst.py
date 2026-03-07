import logging
import json
import requests
import time
import config
from requests.exceptions import RequestException

logger = logging.getLogger(__name__)

def call_grok_with_retry(prompt: str, max_retries=3) -> dict:
    if not config.GROK_API_KEY:
        logger.warning("No GROK_API_KEY configured, skipping social analysis")
        return None
        
    url = "https://api.x.ai/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {config.GROK_API_KEY}",
        "Content-Type": "application/json"
    }
    data = {
        "model": "grok-4-1-fast-reasoning",
        "messages": [
            {"role": "system", "content": "You are a social media trends analyzer. Return ONLY valid JSON."},
            {"role": "user", "content": prompt}
        ]
    }

    for attempt in range(max_retries):
        try:
            res = requests.post(url, json=data, headers=headers, timeout=30)
            if res.status_code == 429:
                sleep_time = (2 ** attempt) * 2
                logger.warning(f"Grok Rate limited. Retrying in {sleep_time} seconds...")
                time.sleep(sleep_time)
                continue
            res.raise_for_status()
            raw = res.json()["choices"][0]["message"]["content"]
            
            clean = raw.replace('```json', '').replace('```', '').strip()
            return json.loads(clean)
        except json.JSONDecodeError as e:
            logger.warning(f"Grok returned non-JSON: {e}")
            return {"social_pulse": "Mixed reactions on social media.", "sentiment": 0.0}
        except RequestException as e:
            logger.error(f"Grok request error: {e}")
            sleep_time = (2 ** attempt) * 2
            time.sleep(sleep_time)
        except Exception as e:
            logger.error(f"Grok unexpected error: {e}")
            break
            
    return None

def stage_3_social_analysis(state: dict) -> dict:
    logger.info("Stage 3: Grok Social Analysis")
    import concurrent.futures
    clusters = state.get("clusters", [])
    
    def process_cluster(cluster):
        headline = cluster.get("headline", "")
        actors = ", ".join(cluster.get("actors", []))
        region = cluster.get("region", "")
        
        prompt = f"""Analyze the social media reaction to this news event on X/Twitter. Return ONLY JSON:

Region: {region}
Headline: {headline}
Actors: {actors}

{{
    "social_pulse": "2-3 sentences describing what people on social media are saying about this. Use simple language anyone can understand.",
    "sentiment": 0.0
}}

The sentiment score should be from -1.0 (very negative reaction) to 1.0 (very positive reaction).
"""
        result = call_grok_with_retry(prompt)
        if result:
            cluster["social_pulse"] = result.get("social_pulse", "Mixed reactions online.")
            cluster["sentiment"] = result.get("sentiment", 0.0)
        else:
            cluster["social_pulse"] = "Social media data currently unavailable."
            cluster["sentiment"] = 0.0
            
        return cluster

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as executor:
        enriched_clusters = list(executor.map(process_cluster, clusters))
        
    return {"clusters": enriched_clusters}
