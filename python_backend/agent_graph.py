import os
import json
import logging
import hashlib
from datetime import datetime, timezone
import concurrent.futures
from typing import TypedDict, List, Dict, Any, Optional
import requests

from langgraph.graph import StateGraph, END
import config
from supabase import create_client, Client
from sklearn.cluster import DBSCAN
import numpy as np
import google.generativeai as genai

# Configure Gemini for Embeddings & Synthesis
genai.configure(api_key=config.GEMINI_API_KEY)

logger = logging.getLogger(__name__)

# --- Data Structures ---
class ClusterState(TypedDict):
    cluster_id: str
    headline: str
    actors: List[str]
    geo: Dict[str, float]
    goldstein_avg: float
    sources: List[str]
    perplexity_summary: Optional[str]
    grok_summary: Optional[str]
    synthesis: Optional[Dict[str, Any]] # Output from stage 3

class PipelineState(TypedDict):
    raw_events: List[Dict[str, Any]]
    top_clusters: List[ClusterState]
    current_run_id: str

# --- Helper Functions ---
def get_supabase() -> Client:
    if not config.SUPABASE_URL or not config.SUPABASE_SERVICE_ROLE_KEY:
        raise ValueError("Missing Supabase credentials")
    return create_client(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY)

from gdelt_fetch import fetch_gdelt_geo

def generate_embeddings(texts: List[str]) -> List[List[float]]:
    try:
        if not texts: return []
        result = genai.embed_content(
            model="models/gemini-3-flash-preview",
            content=texts,
            task_type="clustering"
        )
        return result['embedding']
    except Exception as e:
        logger.error(f"Embedding failed: {e}")
        return []

def call_perplexity(cluster: dict) -> str:
    # 200 token summary of verification and lenses
    if not config.PERPLEXITY_API_KEY: return None
    try:
        url = "https://api.perplexity.ai/chat/completions"
        headers = {
            "Authorization": f"Bearer {config.PERPLEXITY_API_KEY}",
            "Content-Type": "application/json"
        }
        prompt = f"Verify this event and summarize how different media lenses are covering it (max 200 tokens). Headline: {cluster['headline']}"
        data = {
            "model": "sonar-reasoning-pro",
            "messages": [{"role": "user", "content": prompt}]
        }
        res = requests.post(url, json=data, headers=headers, timeout=30)
        res.raise_for_status()
        return res.json()["choices"][0]["message"]["content"]
    except Exception as e:
        logger.error(f"Perplexity error on cluster {cluster['cluster_id']}: {e}")
        return None

def call_grok(cluster: dict) -> str:
    # 150 token summary for real-time sentiment, rumor flagging, and agreement score
    if not config.GROK_API_KEY: return None
    try:
        url = "https://api.x.ai/v1/chat/completions"
        headers = {
            "Authorization": f"Bearer {config.GROK_API_KEY}",
            "Content-Type": "application/json"
        }
        prompt = f"Analyze Twitter/X sentiment for this event. Flag rumors and state cross-lens agreement (max 150 tokens). Headline: {cluster['headline']}"
        data = {
            "model": "grok-4-1-fast-reasoning",
            "messages": [{"role": "user", "content": prompt}]
        }
        res = requests.post(url, json=data, headers=headers, timeout=30)
        res.raise_for_status()
        return res.json()["choices"][0]["message"]["content"]
    except Exception as e:
        logger.error(f"Grok error on cluster {cluster['cluster_id']}: {e}")
        return None

# --- Nodes ---
def stage_0_clustering(state: PipelineState) -> dict:
    logger.info("Executing Stage 0: Clustering")
    raw_events = state.get("raw_events", [])
    if not raw_events:
        raw_events = fetch_gdelt_geo()
        if not raw_events:
            logger.warning("No live GDELT data available, attempting DB fallback...")
            try:
                 sb = get_supabase()
                 res = sb.table("events").select("*").order("created_at", desc=True).limit(200).execute()
                 raw_events = res.data or []
            except Exception as e:
                 logger.error(f"Failed to fetch raw events from DB fallback: {e}")
                 raw_events = []
    
    if not raw_events: return {"top_clusters": []}
    
    texts_to_embed = [ev.get("title", "") for ev in raw_events]
    embeddings = generate_embeddings(texts_to_embed)
    if not embeddings: return {"top_clusters": []}

    eps = 0.2
    min_samples = 2
    X = np.array(embeddings)
    try:
        db = DBSCAN(eps=eps, min_samples=min_samples, metric='cosine').fit(X)
        labels = db.labels_

        if len(set(labels)) > 50:
             eps = 0.3
             db = DBSCAN(eps=eps, min_samples=min_samples, metric='cosine').fit(X)
             labels = db.labels_
    except Exception as e:
        logger.error(f"DBSCAN clustering failed: {e}")
        return {"top_clusters": []}

    clusters_map = {}
    for idx, label in enumerate(labels):
        if label == -1: continue # Noise
        if label not in clusters_map: clusters_map[label] = []
        clusters_map[label].append(raw_events[idx])

    top_clusters = []
    for lbl, evs in clusters_map.items():
         if len(evs) < 2: continue
         main_ev = evs[0]
         cluster_id_raw = f"{main_ev.get('title')}_{main_ev.get('lat', 0.0)}_{main_ev.get('lng', 0.0)}_{datetime.now(timezone.utc).strftime('%Y-%m-%d-%H')}"
         cluster_id = hashlib.md5(cluster_id_raw.encode()).hexdigest()

         sources = list(set([e.get("source_url") for e in evs if e.get("source_url")]))
         top_clusters.append({
             "cluster_id": cluster_id,
             "headline": main_ev.get("title"),
             "actors": ["Actor1", "Actor2"], 
             "geo": {"lat": main_ev.get("lat", 0.0), "lng": main_ev.get("lng", 0.0)},
             "goldstein_avg": 0.0,
             "sources": sources,
             "perplexity_summary": None,
             "grok_summary": None,
             "synthesis": None
         })
    
    top_clusters = sorted(top_clusters, key=lambda c: len(c["sources"]), reverse=True)[:10]
    logger.info(f"Stage 0 found {len(top_clusters)} top clusters.")
    return {"top_clusters": top_clusters}

def stage_1_and_2_enrichment(state: PipelineState) -> dict:
    logger.info("Executing Stage 1 & 2: Parallel Enrichment")
    clusters = state.get("top_clusters", [])
    if not clusters: return {"top_clusters": []}

    # Parallel processing of Perplexity and Grok
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as executor:
        futures_pplx = {executor.submit(call_perplexity, c): c for c in clusters}
        futures_grok = {executor.submit(call_grok, c): c for c in clusters}

        # Process results
        for future in concurrent.futures.as_completed(futures_pplx):
            c = futures_pplx[future]
            c["perplexity_summary"] = future.result()

        for future in concurrent.futures.as_completed(futures_grok):
            c = futures_grok[future]
            c["grok_summary"] = future.result()

    return {"top_clusters": clusters}

def stage_3_synthesis(state: PipelineState) -> dict:
    logger.info("Executing Stage 3: Gemini Synthesis")
    clusters = state.get("top_clusters", [])
    if not clusters: return {"top_clusters": []}

    try:
        model = genai.GenerativeModel("gemini-3.1-pro-preview")
        
        # Prepare intermediate schema payload
        payload_events = []
        for c in clusters:
            payload_events.append({
                "cluster_id": c["cluster_id"],
                "headline": c["headline"],
                "actors": c["actors"],
                "geo": c["geo"],
                "goldstein_avg": c["goldstein_avg"],
                "perplexity_summary": c["perplexity_summary"],
                "grok_summary": c["grok_summary"],
                "sources": c["sources"]
            })

        prompt = f"""
        You are a geopolitical intelligence synthesis agent. Parse these cluster summaries and output strictly valid JSON matching this schema:
        {{
            "events": [
                {{
                    "cluster_id": "string",
                    "layers": ["military_security", "diplomatic_political", ...],
                    "lenses": {{
                        "western": {{ "sentiment": -1.5, "summary": "...", "covered": true }},
                        ...
                    }},
                    "cross_lens_agreement_score": 85.5
                }}
            ],
            "todays_snapshot": [ "Bullet point 1", "Bullet point 2" ],
            "narrative_divergence": {{ "western": "...", "iranian": "..." }}
        }}
        
        Default unknown sources to "neutral" lens with a flag "lens_inferred: true" in the JSON properties.
        Data: {json.dumps(payload_events)}
        """
        
        # Call Gemini
        response = model.generate_content(prompt)
        raw_text = response.text.replace('```json', '').replace('```', '').strip()
        synthesis = json.loads(raw_text)
        
        # Merge synthesis back into clusters state
        events_synth = {e["cluster_id"]: e for e in synthesis.get("events", [])}
        for c in clusters:
            c["synthesis"] = events_synth.get(c["cluster_id"])
            c["todays_snapshot"] = synthesis.get("todays_snapshot", [])
            c["narrative_divergence"] = synthesis.get("narrative_divergence", {})
            
    except Exception as e:
        logger.error(f"Stage 3 Gemini Synthesis failed: {e}")

    return {"top_clusters": clusters}

def save_to_db(state: PipelineState) -> dict:
    logger.info("Saving results to Supabase DB")
    clusters = state.get("top_clusters", [])
    if not clusters: return state
    
    try:
        sb = get_supabase()
        db_events = []
        for c in clusters:
            s_data = c.get("synthesis") or {}
            db_events.append({
                "cluster_id": c["cluster_id"],
                "headline": c["headline"],
                "actors": c["actors"],
                "lat": c["geo"].get("lat", 0.0),
                "lng": c["geo"].get("lng", 0.0),
                "goldstein_avg": c["goldstein_avg"],
                "layers": s_data.get("layers", []),
                "lenses": s_data.get("lenses", {}),
                "cross_lens_agreement_score": s_data.get("cross_lens_agreement_score", 0)
            })
            
        if db_events:
            sb.table("geopolitical_events").upsert(db_events, on_conflict="cluster_id").execute()
            
        # Update strategic assessments
        # In a real app we might only take the first non-empty snapshot
        first_c = clusters[0]
        snapshot = first_c.get("todays_snapshot", [])
        divergence = first_c.get("narrative_divergence", {})
        
        if snapshot or divergence:
             sb.table("strategic_assessments").insert({
                 "executive_summary": "Auto-generated snapshot",
                 "todays_snapshot": snapshot,
                 "narrative_divergence": divergence
             }).execute()
             
        # Log successful run
        sb.table("pipeline_runs").insert({
             "stage": "complete",
             "cluster_count": len(clusters),
             "status": "success"
        }).execute()
        
    except Exception as e:
        logger.error(f"DB Save failed: {e}")
        try:
             get_supabase().table("pipeline_runs").insert({
                 "stage": "db_save",
                 "status": "error",
                 "error_message": str(e)
             }).execute()
        except: pass

    logger.info("Pipeline Execution Complete")
    return state

# --- Graph Assembly ---
def build_and_run_graph(injected_events: list = None):
    logger.info("Building and running LangGraph pipeline")
    
    try:
         sb = get_supabase()
         res = sb.table("pipeline_state").select("is_running").eq("id", 1).execute()
         if res.data and res.data[0].get("is_running"):
             logger.warning("Pipeline is already running. Aborting this run.")
             return
         sb.table("pipeline_state").update({"is_running": True, "started_at": datetime.now(timezone.utc).isoformat()}).eq("id", 1).execute()
    except Exception as e:
         logger.error(f"Could not lock pipeline state: {e}")
         return
         
    try:
        workflow = StateGraph(PipelineState)

        workflow.add_node("stage_0", stage_0_clustering)
        workflow.add_node("stage_1_and_2", stage_1_and_2_enrichment)
        workflow.add_node("stage_3", stage_3_synthesis)
        workflow.add_node("save_db", save_to_db)

        workflow.set_entry_point("stage_0")
        workflow.add_edge("stage_0", "stage_1_and_2")
        workflow.add_edge("stage_1_and_2", "stage_3")
        workflow.add_edge("stage_3", "save_db")
        workflow.add_edge("save_db", END)

        app = workflow.compile()
        
        # Execute the pipeline with injected events
        app.invoke({"raw_events": injected_events or [], "top_clusters": [], "current_run_id": "run_1"})
    finally:
         try:
             get_supabase().table("pipeline_state").update({"is_running": False}).eq("id", 1).execute()
         except: pass

