# OSINT Map: LangGraph Agentic Workflow

This document outlines the architecture for the **LangGraph Agentic Workflow** powering the backend of the THEATER WATCH OSINT Map application. 

## Objective
The goal of this workflow is to ingest extremely high-volume, unverified data feeds (GDELT, Social Media, Aviation APIs), process them intelligently through decentralized AI agents, and output structured, geo-located, and bias-rated intelligence for the web dashboard.

## LangGraph Node & Edge Architecture

The workflow is modeled as a state graph using **LangGraph**, orchestrating several specialized LLM sub-agents.

### State Schema
The ongoing state passed between nodes includes:
- `raw_items`: Batch of incoming raw data (X posts, GDELT articles, flight alerts).
- `processed_events`: Entities fully processed and ready for DB insertion.
- `errors`: Dead-letters or flagged items for human review.

### Nodes (Agents)

#### 1. Ingestion & Triage Node (Router)
- **Role:** Takes raw data streams from the Python backend scrapers/Supabase webhooks.
- **Function:** Determines the nature of the data (Social, Aviation, Geopolitical Article).
- **Routing:** Sends the data to the correct specialized processing agent.

#### 2. Social Media Extraction Agent
- **Role:** Parses incoming posts from key X/Twitter accounts.
- **Function:** 
  - Extracts locations, key actors, and potential casualty/strike metrics.
  - Flags keywords (e.g., "strike", "missile", "regime change").
  - Deduplicates repetitive posts across accounts.

#### 3. GDELT / Article Analysis Agent
- **Role:** Analyzes raw intelligence reports and articles.
- **Function:**
  - Extracts `Actor1 -> Actor2` relationships.
  - Generates the **Goldstein Impact Scale** (conflictual vs. cooperative).
  - Assigns a **Perspective/Lens** (Western vs Iranian vs Regional vs Neutral vs Global South).
  - Summarizes the core narrative.

#### 4. Geolocation & Mapping Agent
- **Role:** Adds geographical metadata to any processed event.
- **Function:** Takes locations identified by the Social/GDELT agents (e.g., "Prince Sultan Airbase", "Tehran", "Strait of Hormuz") and transforms them into standardized GeoJSON points and polygons.

#### 5. Verification & Synthesis Node
- **Role:** Quality Control.
- **Function:** 
  - Compares the event against a "Cross-Lens Agreement" mechanism. If an event is reported similarly by multiple lenses, confidence increases.
  - If an event is single-sourced and highly inflammatory, it is flagged as `unverified`.
  - Finalizes the data payload into a standardized JSON format.

#### 6. Supabase Sync Node
- **Role:** Output.
- **Function:** Commits the parsed JSON objects into the corresponding Supabase PostgreSQL tables (`events`, `flights`, `social_posts`). Triggers realtime broadcast to the frontend Map dashboard.

## Deployment & Execution
- **Environment:** The LangGraph pipeline runs on the Python backend (`/python_backend`).
- **Trigger:** Configured to run batch processes every 30-60 seconds to maintain near real-time map updates.
- **DB Sink:** Supabase, using Edge Functions for any additional fast-path lightweight data processing bridging the DB to the frontend.
