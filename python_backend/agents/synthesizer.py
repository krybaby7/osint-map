import logging
import json
import google.generativeai as genai
import config

logger = logging.getLogger(__name__)

if config.GEMINI_API_KEY:
    genai.configure(api_key=config.GEMINI_API_KEY)
    gemini_model = genai.GenerativeModel('gemini-2.5-flash')
else:
    logger.error("No GEMINI_API_KEY configured")

def stage_4_synthesize(state: dict) -> dict:
    logger.info("Stage 4: Gemini Synthesizer")
    if not config.GEMINI_API_KEY:
        return state
        
    clusters = state.get("clusters", [])
    
    for cluster in clusters:
        events_text = "\\n".join([f"- {ev.get('title')}" for ev in cluster.get('raw_events', [])[:10]])
        research = cluster.get("perplexity_research", {}).get("what_happened", "")
        
        prompt = f"""You are a neutral intelligence analyst. Given these source headlines and a research summary, provide a final concise summary of exactly what happened.

Research Summary: {research}

Raw Headlines:
{events_text}

Return ONLY valid JSON (no markdown):
{{
    "summary": "2-3 precise sentences",
    "confidence": "HIGH" // Must be exactly HIGH, MEDIUM, LOW, or DEVELOPING
}}
"""
        try:
            response = gemini_model.generate_content(prompt)
            raw = response.text
            clean = raw.replace('```json', '').replace('```', '').strip()
            result = json.loads(clean)
            
            cluster["summary"] = result.get("summary", research)
            
            # Sanitize confidence
            conf = str(result.get("confidence", "DEVELOPING")).upper()
            if conf not in ["HIGH", "MEDIUM", "LOW", "DEVELOPING"]:
                conf = "DEVELOPING"
            cluster["confidence"] = conf
            
        except Exception as e:
            logger.error(f"Gemini Synthesis error: {e}")
            cluster["summary"] = research
            cluster["confidence"] = "DEVELOPING"
            
    return {"clusters": clusters}
