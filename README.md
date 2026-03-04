# THEATER WATCH — OSINT Live Intelligence Map

THEATER WATCH is a real-time Open Source Intelligence (OSINT) web application designed to track and visualize ongoing conflict dynamics (specifically focusing on Iran vs. US/Israel operations) directly on an interactive map.

## Core Features

The webapp is built around three primary modules, supported by an advanced AI-driven backend:

### 1. Social Media Tracking Module
- **Live Feed Tracking:** Aggregates and displays the latest posts, threads, and media from key X (Twitter) accounts in near real-time (every 30-60 seconds).
- **Auto-Geolocation:** Parses posts for specific location keywords (e.g., "Tehran", "Tel Aviv", or airbase names) and automatically plots them as interactive pins on the map.
- **Keyword Highlighting:** Flags and highlights critical keywords relating to strikes, leadership statements, diplomacy, casualties, or proxies to provide immediate visual context.
- **Categorization:** Organizes monitored accounts into tiers such as Official Primary Sources, Top Journalists & Analysts, Think Tanks, and strong OSINT trackers.
- **Media Previews:** Displays embedded media, including strike videos or satellite imagery, directly within the feed and map popups.

### 2. Live Aviation & Airport Activity Layer
- **Real-Time Aircraft Tracking:** Overlays live flight data, prioritizing military support aircraft like aerial refueling tankers, AWACS (Battle Management), heavy cargo, and ISR/Recon aircraft.
- **Visual Color-Coding:** Uses color-coded icons to identify aircraft types at a glance (e.g., Tankers = Blue, AWACS = Purple, Cargo = Green, ISR = Orange).
- **Airport Status Monitoring:** Tracks major Middle Eastern airports for cancellations, NOTAM (Notice to Air Missions) statuses, and unusual military arrivals.
- **Airspace/FIR Status:** Visualizes restricted or closed flight information regions (FIRs) via dynamically colored polygons to instantly indicate airspace escalation.

### 3. "Geopolitical Intelligence Web" (GDELT & Narrative Analysis)
- **Bias-Aware Lenses:** Groups events into perspectives (Western, Iranian, Regional, Neutral, Global South) so users can compare narratives.
- **Actor & Relationship Graph:** Tags events by Actor1 -> Actor2 impact, visualizing escalatory or cooperative trends.
- **Confidence Overlay:** Uses cross-lens consensus and Goldstein scale impact to help users filter noise from high-impact events.

## Technical Architecture
- **Frontend Engine:** Built using HTML, CSS, and vanilla JavaScript mapping via **MapLibre GL JS** / **Leaflet.js**. UI features a dark neon cyber/OSINT aesthetic.
- **Backend & Data Processing:** Powered by **Supabase** (PostgreSQL, Edge Functions) and a sophisticated **LangGraph Agentic Workflow** (see `AGENTIC_WORKFLOW.md` for backend details). Data streams are ingested via Python into the database, processed by LLMs, and pushed to the map.

## How to Run Locally

Serve the directory using a simple local HTTP server. For instance, using Python 3:

```bash
python -m http.server 8080
```

Then, open your browser and navigate to:
`http://localhost:8080/osint-map.html`
