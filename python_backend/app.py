import logging
from fastapi import FastAPI, Header, HTTPException, BackgroundTasks
from pydantic import BaseModel
import config

# Setup logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger(__name__)

from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="OSINT Map Geopolitical Pipeline")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class PipelineRequest(BaseModel):
    run_mode: str = "scheduled"
    raw_events: list = None

def run_geopolitics_pipeline(raw_events=None):
    logger.info("Pipeline started execution in background.")
    try:
        from agent_graph import run_synchronous_pipeline
        run_synchronous_pipeline()
    except Exception as e:
        logger.error(f"Pipeline failed: {str(e)}", exc_info=True)
    finally:
        logger.info("Pipeline finished execution, releasing lock.")
        try:
            from supabase import create_client
            sb = create_client(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY)
            sb.table("pipeline_state").update({"is_running": False}).eq("id", 1).execute()
        except Exception as e:
            logger.warning(f"Failed to release pipeline lock: {e}")

@app.post("/run-pipeline")
async def trigger_pipeline(
    req: PipelineRequest, 
    background_tasks: BackgroundTasks,
    x_pipeline_secret: str = Header(None)
):
    if not x_pipeline_secret or x_pipeline_secret != config.PIPELINE_SECRET:
        logger.warning("Unauthorized pipeline trigger attempt.")
        raise HTTPException(status_code=401, detail="Unauthorized")
    
    # Set is_running=true NOW (synchronously) so the frontend sees it
    # immediately when polling — not 6+ seconds later when the background
    # task finishes importing agent_graph
    try:
        from supabase import create_client
        sb = create_client(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY)
        sb.table("pipeline_state").update({
            "is_running": True,
            "started_at": __import__('datetime').datetime.now(__import__('datetime').timezone.utc).isoformat()
        }).eq("id", 1).execute()
        logger.info("Pipeline lock set synchronously.")
    except Exception as e:
        logger.warning(f"Failed to pre-set pipeline lock: {e}")
    
    logger.info(f"Received valid pipeline trigger (mode: {req.run_mode}). Queuing background task.")
    background_tasks.add_task(run_geopolitics_pipeline, req.raw_events)
    
    return {"status": "accepted", "message": "Pipeline queued for execution."}

@app.get("/pipeline-status")
def pipeline_status():
    """Check if the pipeline is currently running. Frontend polls this after triggering."""
    try:
        from supabase import create_client
        sb = create_client(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY)
        res = sb.table("pipeline_state").select("is_running, started_at").eq("id", 1).execute()
        if res.data:
            row = res.data[0]
            return {
                "is_running": row.get("is_running", False),
                "started_at": row.get("started_at"),
            }
        return {"is_running": False, "started_at": None}
    except Exception as e:
        logger.error(f"Pipeline status check failed: {e}")
        return {"is_running": False, "error": str(e)}

@app.get("/fetch-gdelt")
def fetch_gdelt():
    from gdelt_fetch import fetch_gdelt_geo
    events = fetch_gdelt_geo()
    if not events:
        logger.warning("GDELT returned no events — returning empty list, pipeline will proceed without new GDELT data")
    return {"raw_events": events}

@app.get("/health")
def health_check():
    return {"status": "ok"}
