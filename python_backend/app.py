import logging

from fastapi import BackgroundTasks, FastAPI, Header, HTTPException
from pydantic import BaseModel

import config
from fastapi.middleware.cors import CORSMiddleware
from live_traffic import (
    get_live_traffic_snapshot,
    start_live_traffic_services,
    stop_live_traffic_services,
)

# Setup logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger(__name__)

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


@app.on_event("startup")
async def startup_live_traffic() -> None:
    await start_live_traffic_services()


@app.on_event("shutdown")
async def shutdown_live_traffic() -> None:
    await stop_live_traffic_services()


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
    x_pipeline_secret: str = Header(None),
):
    if not x_pipeline_secret or x_pipeline_secret != config.PIPELINE_SECRET:
        logger.warning("Unauthorized pipeline trigger attempt.")
        raise HTTPException(status_code=401, detail="Unauthorized")

    # Set is_running=true now so the frontend sees it immediately when polling.
    try:
        from supabase import create_client

        sb = create_client(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY)
        sb.table("pipeline_state").update(
            {
                "is_running": True,
                "started_at": __import__("datetime").datetime.now(__import__("datetime").timezone.utc).isoformat(),
            }
        ).eq("id", 1).execute()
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
        logger.warning("GDELT returned no events; returning empty list so the pipeline can proceed.")
    return {"raw_events": events}


@app.get("/live-traffic")
async def live_traffic(
    south: float | None = None,
    west: float | None = None,
    north: float | None = None,
    east: float | None = None,
):
    return await get_live_traffic_snapshot(south=south, west=west, north=north, east=east)


@app.get("/health")
def health_check():
    return {"status": "ok"}
