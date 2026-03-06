import logging
from langgraph.graph import StateGraph, END
from typing import TypedDict, List, Dict, Any

from agents.classifier import stage_0_cluster_articles
from agents.researcher import stage_2_research_events
from agents.social_analyst import stage_3_social_analysis
from agents.synthesizer import stage_4_synthesize
from agents.db_writer import stage_5_db_writer
from agents.report_writer import stage_6_report_writer
from gdelt_fetch import fetch_gdelt_geo

# Configure basic logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger(__name__)

class PipelineState(TypedDict):
    raw_events: List[Dict[str, Any]]
    clusters: List[Dict[str, Any]]
    daily_report: Dict[str, Any]

def build_pipeline():
    workflow = StateGraph(PipelineState)
    
    # Add nodes
    workflow.add_node("gdelt_and_classifier", stage_0_cluster_articles)
    workflow.add_node("researcher", stage_2_research_events)
    workflow.add_node("social_analyst", stage_3_social_analysis)
    workflow.add_node("synthesizer", stage_4_synthesize)
    workflow.add_node("db_writer", stage_5_db_writer)
    workflow.add_node("report_writer", stage_6_report_writer)
    
    # Define edges
    # Force single threaded pipeline order
    workflow.set_entry_point("gdelt_and_classifier")
    workflow.add_edge("gdelt_and_classifier", "researcher")
    workflow.add_edge("researcher", "social_analyst")
    workflow.add_edge("social_analyst", "synthesizer")
    workflow.add_edge("synthesizer", "db_writer")
    workflow.add_edge("db_writer", "report_writer")
    workflow.add_edge("report_writer", END)
    
    app = workflow.compile()
    return app

def run_synchronous_pipeline():
    """Run the pipeline end-to-end synchronously."""
    try:
        app = build_pipeline()
        initial_state = {
            "raw_events": fetch_gdelt_geo(),
            "clusters": [],
            "daily_report": {}
        }
        
        logger.info("Starting new Theater Watch pipeline run...")
        
        # Execute the pipeline
        final_state = app.invoke(initial_state)
        
        logger.info("Pipeline run completed successfully.")
        return final_state
        
    except Exception as e:
        logger.error(f"Pipeline execution failed: {e}", exc_info=True)
        return None
