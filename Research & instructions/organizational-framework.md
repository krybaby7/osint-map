**The "Geopolitical Intelligence Web" – a layered, interconnected organizational framework for your OSINT map app.**

This structure turns raw GDELT floods (thousands of articles, events, and signals) into a clear, navigable "web" that average users can intuitively explore. It emphasizes balance, context, and human-scale storytelling while surfacing maximum information without overwhelming anyone. Think of it as a dynamic dashboard where every piece of data lives at the intersection of multiple dimensions (location on map + category + perspective + impact + connections). Users toggle layers, filters, and views like switching camera angles on the same situation.

### 1. Core Map Layers (Visual Foundation – "What Happened Where")
- **Primary toggleable layers** based on real-world domains (multi-tagged so one event can appear in 2–3 layers simultaneously):
  - **Military/Security** (strikes, troop movements, threats, force posture, cyber ops, proxy actions).
  - **Diplomatic/Political** (statements, negotiations, alliances, criticisms, sanctions announcements).
  - **Economic/Financial** (oil flows, sanctions effects, trade disruptions, market reactions, energy security).
  - **Societal/Humanitarian** (protests, civilian impacts, displacement, aid appeals, environmental side-effects like oil spills or infrastructure damage).
  - **Informational/Narrative** (propaganda claims, media framing, official statements without physical action).
- Each layer has distinct icons/colors on the map (e.g., red explosion for military, blue handshake for diplomatic, green dollar for economic).
- Cluster heat for density + time-slider to animate "how this hotspot evolved over the last 24h / 7d / 30d".
- Default view: All layers faintly visible; user clicks one to spotlight it.

### 2. Source Perspective "Lenses" (The Bias-Aware Balance System)
Group every GDELT-sourced article into 4–5 persistent "lenses" (color-coded badges on every map pin and sidebar). This directly addresses your ownership/framing point and lets users instantly see "who is telling what version."

- **Western/US-Israel Aligned Lens** (major US/EU/Israeli outlets + aligned think-tanks).
- **Iranian/State-Aligned Lens** (official Iranian media + close allies).
- **Regional Arab/Islamic Lens** (Qatari, Saudi, Turkish, etc. – often nuanced by sub-region).
- **Neutral/International Lens** (wire services like Reuters/AP, BBC, major European non-aligned).
- **Global South/Alternative Lens** (BRICS, independent, or non-Western voices).

For every map pin or event card:
- Show a small "lens wheel" (5 colored dots) indicating which lenses covered it.
- Average tone/sentiment score per lens (e.g., "Western lens: strongly negative toward Iran | Iranian lens: strongly positive").
- One-click "Compare Narratives" popup: Side-by-side key quotes or summaries from each lens on the exact same event.

This turns bias into a feature: Users quickly spot consensus (all lenses agree → high-confidence event) vs. divergence (only one lens reports → possible framing or unverified claim).

### 3. Actor & Relationship Web (The "Who vs. Who" Graph)
- Central actors fixed for your focus: Iran (incl. IRGC), US, Israel, plus major proxies (Hezbollah, Houthis, etc.) as toggleable.
- Every event tagged by primary Actor1 → Actor2 (directly from GDELT).
- Click any map pin or actor icon → opens an interactive mini-network graph showing:
  - Direct links (e.g., "Iran threatens US" or "US sanctions Iran").
  - Strength of relationship (frequency + Goldstein impact scale from GDELT: -10 highly conflictual to +10 cooperative).
  - Secondary connections (e.g., how a strike links to economic ripple on oil prices).
- Global "Actor Heat" sidebar: "Iran most active in military domain today; US dominant in diplomatic."

### 4. Impact & Confidence Overlay (Quick Judgment Layer)
- Built-in GDELT signals automatically applied:
  - Goldstein Scale (visual bar: red negative impact vs. green positive).
  - Average global tone + per-lens tone.
  - "Cross-Lens Agreement" score (0–100%: how many lenses report the event similarly).
  - Event scale (minor statement vs. major kinetic action).
- Filter sliders: "Show only high-impact / high-consensus events" for casual users; advanced users can drill into low-confidence "rumor clusters."

### 5. Narrative & Trend Summaries (The "Big Picture" Dashboard)
- Always-visible right sidebar with three auto-generated briefs (refreshed in real-time):
  - **Today's Snapshot** – 3–5 bullet key developments, balanced across lenses.
  - **Narrative Divergence** – "What each lens emphasizes most right now" (e.g., Western: "Iranian aggression"; Iranian: "Western provocation"; Regional: "Humanitarian fallout").
  - **Emerging Trends** – Rising domains (e.g., "Economic pressure spiking +40%"), flashpoint watchlist (Strait of Hormuz, nuclear sites, proxies).
- "Balanced View" master button: One click hides all single-lens-only items and surfaces only multi-lens corroborated events with neutral summary text.

### 6. Interconnections & Drill-Down (The True "Web" Experience)
Everything links:
- Map pin → event card → lens comparison → actor graph → related past events on timeline → trend charts.
- Search or filter anywhere propagates across all views (e.g., filter "economic" + "Iran" instantly updates map, graph, and summaries).
- Historical depth toggle: Overlay last 7/30/90 days to show escalation patterns without cluttering real-time view.
- Educational micro-tooltips everywhere (e.g., hover a lens badge: "This group tends to frame X as... based on ownership patterns").

### Why This Creates the Optimal Geopolitical Lens for Average Users
- **Maximum info, minimum noise**: GDELT volume is fully ingested but sliced into clean, toggleable dimensions.
- **Fair judgment built-in**: Users never see raw "firehose"; they always see contrasting perspectives side-by-side.
- **Human-scale**: Starts simple (map + layers + one summary panel) but rewards curiosity (graphs, comparisons, trends).
- **Actionable clarity**: Average person walks away understanding "Here’s what’s happening, here’s how different sides see it, here’s what it might mean next" instead of drowning in articles.
- **Scalable & future-proof**: Add new domains (space/cyber if relevant) or lenses effortlessly; works for any conflict.

