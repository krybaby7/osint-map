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
    # Depending on trigger needs, could pass start/end dates, testing flags, etc.
    run_mode: str = "scheduled"
    raw_events: list = None

def run_geopolitics_pipeline(raw_events=None):
    logger.info("Pipeline started execution in background.")
    try:
        from agent_graph import build_and_run_graph
        build_and_run_graph(injected_events=raw_events)
    except Exception as e:
        logger.error(f"Pipeline failed: {str(e)}", exc_info=True)
    finally:
        logger.info("Pipeline finished execution.")

@app.post("/run-pipeline")
async def trigger_pipeline(
    req: PipelineRequest, 
    background_tasks: BackgroundTasks,
    x_pipeline_secret: str = Header(None)
):
    if not x_pipeline_secret or x_pipeline_secret != config.PIPELINE_SECRET:
        logger.warning("Unauthorized pipeline trigger attempt.")
        raise HTTPException(status_code=401, detail="Unauthorized")
    
    logger.info(f"Received valid pipeline trigger (mode: {req.run_mode}). Queuing background task.")
    background_tasks.add_task(run_geopolitics_pipeline, req.raw_events)
    
    return {"status": "accepted", "message": "Pipeline queued for execution."}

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
