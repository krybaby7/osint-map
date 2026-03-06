# THEATER WATCH — Full Implementation Guide

## For: AI Agent / Developer
## From: Product Owner (Adam)
## Date: March 2026

---

## 1. PRODUCT VISION

**One sentence:** A webapp that shows news events on a map and reveals who owns every news source covering them, so users can see how the same story gets framed differently depending on who's paying for the journalism.

**Tagline:** "Who Owns The News · Every Side Of Every Story"

**Target user:** Someone who is NOT into geopolitics. A smart 10-year-old should be able to open this app and understand what's happening in the world, who the key players are, what each side wants, and who is telling them what.

**What makes this different from every other news app:** Every news event shows the SAME story told by 3-6 different outlets, each color-coded by ownership (state-funded, corporate, independent). The user instantly sees: "Oh, the Iranian state outlet says X, the US corporate outlet says Y, and the independent wire service says Z." Bias becomes visible and educational.

---

## 2. ARCHITECTURE OVERVIEW

```
┌─────────────────────────────────────────────────────┐
│                    FRONTEND                          │
│         React (Next.js or Vite + React)              │
│                                                      │
│  ┌──────────┐  ┌────────────────┐  ┌──────────────┐ │
│  │ Map View │  │ Perspective    │  │ Static Pages │ │
│  │ (Leaflet)│  │ Panel (core)   │  │ (Outlets,    │ │
│  │          │  │                │  │  Armies etc) │ │
│  └──────────┘  └────────────────┘  └──────────────┘ │
└───────────────────────┬─────────────────────────────┘
                        │ reads from
                        ▼
┌─────────────────────────────────────────────────────┐
│                   SUPABASE                           │
│  ┌──────────────────┐  ┌─────────────────────────┐  │
│  │ story_clusters   │  │ media_outlets           │  │
│  │ (daily events)   │  │ (ownership registry)    │  │
│  ├──────────────────┤  ├─────────────────────────┤  │
│  │ source_articles  │  │ daily_reports           │  │
│  │ (per-outlet)     │  │ (end-of-day AI report)  │  │
│  ├──────────────────┤  ├─────────────────────────┤  │
│  │ key_figures      │  │ military_assets         │  │
│  │ (people/orgs)    │  │ (armies, planes)        │  │
│  └──────────────────┘  └─────────────────────────┘  │
└───────────────────────┬─────────────────────────────┘
                        │ writes to
                        ▼
┌─────────────────────────────────────────────────────┐
│               PYTHON BACKEND                         │
│           FastAPI + LangGraph Pipeline                │
│                                                      │
│  Scheduled: runs once at end of each day             │
│  Manual: triggered by admin via button               │
│                                                      │
│  Stage 0: Fetch GDELT articles                       │
│  Stage 1: Group by region × theme                    │
│  Stage 2: Perplexity researches each cluster         │
│  Stage 3: Grok gets social media pulse               │
│  Stage 4: Gemini synthesizes child-friendly summary  │
│  Stage 5: Save to Supabase                           │
│  Stage 6: Generate end-of-day report                 │
└─────────────────────────────────────────────────────┘
```

---

## 3. DATABASE SCHEMA (Supabase PostgreSQL)

### 3.1 `media_outlets` — The Ownership Registry (CRITICAL TABLE)

This is the foundation of the entire product. Every outlet that appears in any story must have an entry here.

```sql
CREATE TABLE public.media_outlets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,          -- "Al Jazeera", "CNN", "Press TV"
    domains JSONB DEFAULT '[]'::jsonb,  -- ["aljazeera.com", "aljazeera.net"]
    
    -- OWNERSHIP (the core feature)
    ownership_type TEXT NOT NULL,        -- see OWNERSHIP_TYPES below
    owner_name TEXT,                     -- "Qatar Government", "Warner Bros Discovery"
    owner_description TEXT,              -- "Funded by the Qatari royal family's sovereign wealth"
    funding_source TEXT,                 -- "State budget", "Advertising + subscriptions", "License fee"
    country TEXT,                        -- "QA", "US", "IR"
    
    -- BIAS PROFILE (educational)
    known_bias TEXT,                     -- "Pro-Qatar foreign policy", "Pro-US establishment"
    editorial_independence TEXT,         -- "Low - directly controlled by state", "High - trust-owned"
    
    -- VISUAL
    logo_url TEXT,
    color TEXT,                          -- hex color for UI badges
    
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);
```

**OWNERSHIP_TYPES** (use these exact strings):
- `independent` — Wire services (Reuters, AP), non-profit (Guardian's Scott Trust)
- `western_corporate` — US/EU commercial media (CNN, Fox, Bloomberg)
- `western_public` — Public broadcasters (BBC, PBS, DW)
- `israeli_aligned` — Israeli outlets (Haaretz, JPost, Times of Israel, Ynet)
- `iranian_state` — Directly controlled by Iran (Press TV, IRNA, Fars News, Tasnim)
- `iranian_aligned` — Close to Iran/Hezbollah but not state organs (Al Mayadeen, Al Manar)
- `qatari_state` — Qatar-funded (Al Jazeera network)
- `saudi_aligned` — Saudi-linked (Al Arabiya, Arab News, MBC)
- `russian_state` — Russian government (RT, TASS, Sputnik)
- `chinese_state` — Chinese government (CGTN, Xinhua, Global Times)
- `turkish_state` — Turkish government-linked (TRT, Daily Sabah, Anadolu)

**Seed this table with at least 40-50 major outlets.** Include: Reuters, AP, AFP, BBC, CNN, Fox News, MSNBC, NYT, Washington Post, Guardian, Financial Times, Bloomberg, Al Jazeera, Al Arabiya, Middle East Eye, Press TV, IRNA, Fars News, Tasnim, RT, TASS, CGTN, Xinhua, Haaretz, Jerusalem Post, Times of Israel, Ynet, TRT World, Daily Sabah, Arab News, The National (UAE), France24, DW, NHK, and others relevant to Middle East coverage.

### 3.2 `story_clusters` — Daily Event Clusters

Each row is one "story" or "situation" for one day. This is what appears as a hotspot on the map.

```sql
CREATE TABLE public.story_clusters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cluster_id TEXT UNIQUE NOT NULL,     -- "iran_military_security_2026-03-05" (deterministic)
    
    -- WHAT HAPPENED (human-readable)
    title TEXT NOT NULL,                 -- Short: "US launches strikes on Iranian military bases"
    summary TEXT,                        -- 3-4 sentences a 10-year-old can understand
    why_it_matters TEXT,                 -- 1 sentence: why should I care?
    
    -- WHERE
    region TEXT NOT NULL,                -- "iran", "israel", "yemen", etc.
    lat NUMERIC(9,6),
    lng NUMERIC(9,6),
    
    -- CATEGORIZATION (aligned to organizational framework)
    category TEXT NOT NULL,              -- military_security, diplomatic_political, etc.
    
    -- ACTORS
    actors JSONB DEFAULT '[]'::jsonb,    -- ["Iran", "IRGC", "United States", "Israel"]
    
    -- CONFIDENCE
    confidence TEXT DEFAULT 'DEVELOPING', -- CONFIRMED, DEVELOPING, DISPUTED, UNVERIFIED
    event_count INTEGER DEFAULT 1,        -- how many raw articles support this
    
    -- SOCIAL MEDIA PULSE (from Grok)
    social_pulse TEXT,
    
    -- TEMPORAL
    event_date DATE NOT NULL,            -- the day this story belongs to
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_story_clusters_date ON public.story_clusters(event_date);
CREATE INDEX idx_story_clusters_region ON public.story_clusters(region);
```

### 3.3 `source_articles` — Per-Outlet Coverage of Each Story

This is the table that powers the perspective comparison panel. Each row = one outlet's take on one story.

```sql
CREATE TABLE public.source_articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cluster_id TEXT NOT NULL REFERENCES story_clusters(cluster_id),
    
    -- THE SOURCE
    outlet_name TEXT NOT NULL,           -- "Al Jazeera", "CNN" — matches media_outlets.name
    article_title TEXT,                  -- Their headline
    article_url TEXT,                    -- Clickable link
    
    -- THEIR ANGLE (the key insight)
    tone_summary TEXT,                   -- "Emphasizes civilian casualties and questions US motives"
    sentiment NUMERIC(3,1),              -- -2.0 to +2.0 (negative = critical, positive = supportive)
    
    -- OWNERSHIP (denormalized for fast frontend reads)
    ownership_type TEXT,                 -- copied from media_outlets for query speed
    owner_description TEXT,              -- copied from media_outlets
    
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_source_articles_cluster ON public.source_articles(cluster_id);
```

### 3.4 `daily_reports` — End-of-Day AI Synthesis

```sql
CREATE TABLE public.daily_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_date DATE UNIQUE NOT NULL,
    
    -- THE REPORT
    executive_summary TEXT,              -- 2-3 paragraphs, child-friendly
    key_developments JSONB DEFAULT '[]', -- ["Development 1", "Development 2"]
    
    -- NARRATIVE ANALYSIS
    western_focus TEXT,                  -- "Western media focused most on..."
    iranian_focus TEXT,                  -- "Iranian media focused most on..."
    regional_focus TEXT,                 -- "Arab/regional media focused most on..."
    
    -- METRICS
    story_count INTEGER,
    most_covered_region TEXT,
    threat_assessment TEXT,              -- "ELEVATED" etc.
    
    created_at TIMESTAMPTZ DEFAULT now()
);
```

### 3.5 `key_figures` — People and Organizations

Already partially exists. Keep and expand.

```sql
CREATE TABLE public.key_figures (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    role TEXT,                           -- "Supreme Leader of Iran"
    country TEXT,
    side TEXT,                           -- "iran", "us_israel", "russia", "neutral"
    bio TEXT,                            -- 2-3 sentences, child-friendly
    image_url TEXT,
    relevance TEXT,                      -- Why they matter in this conflict
    created_at TIMESTAMPTZ DEFAULT now()
);
```

### 3.6 `military_assets` — Army/Equipment Showcases

```sql
CREATE TABLE public.military_assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    country TEXT NOT NULL,
    asset_type TEXT,                     -- "aircraft", "naval", "missile_system", "ground_forces"
    name TEXT NOT NULL,                  -- "F-35A Lightning II"
    description TEXT,                    -- simple explanation
    quantity TEXT,                       -- "~300 in service"
    image_url TEXT,
    relevance TEXT,                      -- "Used in current strikes on Iran"
    created_at TIMESTAMPTZ DEFAULT now()
);
```

### RLS Policies

```sql
-- All tables: public read, service_role write
ALTER TABLE public.media_outlets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_clusters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.source_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.key_figures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.military_assets ENABLE ROW LEVEL SECURITY;

-- Public read on all
CREATE POLICY "public_read" ON public.media_outlets FOR SELECT USING (true);
CREATE POLICY "public_read" ON public.story_clusters FOR SELECT USING (true);
CREATE POLICY "public_read" ON public.source_articles FOR SELECT USING (true);
CREATE POLICY "public_read" ON public.daily_reports FOR SELECT USING (true);
CREATE POLICY "public_read" ON public.key_figures FOR SELECT USING (true);
CREATE POLICY "public_read" ON public.military_assets FOR SELECT USING (true);
```

---

## 4. BACKEND PIPELINE (Python + FastAPI + LangGraph)

### 4.1 File Structure

```
python_backend/
├── app.py                  # FastAPI server
├── config.py               # Environment variables
├── pipeline.py             # LangGraph pipeline orchestrator
├── agents/
│   ├── gdelt_fetcher.py    # Stage 0: Fetch raw articles
│   ├── classifier.py       # Stage 1: Region × Theme grouping
│   ├── researcher.py       # Stage 2: Perplexity deep research
│   ├── social_analyst.py   # Stage 3: Grok social pulse
│   ├── synthesizer.py      # Stage 4: Gemini child-friendly synthesis
│   └── report_writer.py    # Stage 6: End-of-day report
├── data/
│   └── media_outlets.json  # Seed data for outlet ownership
└── requirements.txt
```

### 4.2 Environment Variables (`.env`)

```
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...

PERPLEXITY_API_KEY=pplx-...
GROK_API_KEY=xai-...
GEMINI_API_KEY=AI...

PIPELINE_SECRET=your-secret-key
```

### 4.3 Pipeline Stages — What Each AI Does and Why

#### Stage 0: GDELT Fetcher (`gdelt_fetcher.py`)

**What it does:** Fetches 100-200 recent article titles + URLs from GDELT.

**How:**
1. Try GDELT DOC API: `https://api.gdeltproject.org/api/v2/doc/doc?query=(Iran OR Israel OR Lebanon OR Syria OR Yemen OR Iraq OR Russia OR Ukraine)&mode=artlist&format=json&maxrecords=150&timespan=1440`
2. If API returns 429/fails, fall back to GDELT Events CSV from `http://data.gdeltproject.org/gdeltv2/lastupdate.txt`
3. For each article, extract: `title`, `source_url`, `source_domain`
4. Map `source_domain` to approximate geo using a keyword→coords dictionary

**Output:** List of `{title, source_url, source_domain, lat, lng}`

**Important:** The GDELT API is unreliable (rate limits, downtime). The CSV fallback from `data.gdeltproject.org` uses different infrastructure and is more reliable. Always implement both paths. See the existing `gdelt_fetch.py` for a working implementation with PowerShell, httpx, requests proxy chain, and CSV fallback.

#### Stage 1: Classifier (`classifier.py`)

**What it does:** Groups raw articles into region × theme buckets.

**How:** Pure keyword matching (no AI needed here, it's fast and deterministic).

**Region keywords:**
- `iran`: iran, tehran, irgc, khamenei, isfahan, natanz, fordow, persian
- `israel`: israel, idf, tel aviv, jerusalem, netanyahu, gaza, negev, dimona
- `lebanon`: lebanon, beirut, hezbollah, lebanese
- `syria`: syria, damascus, assad, syrian
- `yemen`: yemen, houthi, sanaa, aden
- `iraq`: iraq, baghdad, iraqi
- `russia`: russia, moscow, putin, kremlin, russian
- `ukraine`: ukraine, kyiv, zelensky, ukrainian, donbas, crimea

**Theme keywords (5 categories from organizational framework):**
- `military_security`: strike, attack, bomb, missile, drone, military, troops, deploy, intercept, defense, offensive, war, combat, weapon, raid, airstrike, kill, soldier, operation, ceasefire, proxy, militia, hezbollah, houthi, hamas, irgc, idf
- `diplomatic_political`: diplomat, negotiat, sanction, agreement, treaty, summit, ambassador, foreign minister, UN, united nations, resolution, condemn, alliance, peace, talks, election, parliament, government, political
- `economic_financial`: oil, gas, energy, trade, economy, market, price, crude, export, tariff, inflation, currency, bank, financial, pipeline, opec, shipping, port, blockade
- `societal_humanitarian`: civilian, refugee, humanitarian, aid, crisis, displace, protest, casualt, death toll, hospital, infrastructure, water, food, evacuate
- `informational_narrative`: propaganda, media, claim, deny, statement, narrative, disinformation, announce, threat, warn, rhetoric, accuse, blame

**Output:** Dictionary of `(region, theme) -> [list of articles]`. Usually produces 10-20 buckets.

**Cluster ID format:** `{region}_{theme}_{YYYY-MM-DD}` — daily granularity so the same cluster gets upserted (updated) on subsequent runs the same day.

#### Stage 2: Perplexity Researcher (`researcher.py`)

**What it does:** For each cluster, Perplexity does a REAL web search to find what actually happened, gets source URLs, and identifies how different outlets frame the story.

**Why Perplexity:** It has built-in web search. When you ask it about an event, it searches the live web and returns facts + sources. This is the research workhorse.

**API:** `POST https://api.perplexity.ai/chat/completions`
**Model:** `sonar-pro` (good at structured output + web search)

**Prompt for each cluster:**
```
Search for the latest news about this event and return ONLY valid JSON (no markdown):

Region: {region}
Topic: {theme}
Related headline: {headline from top article in cluster}
Key actors: {extracted actor names}

Return this JSON:
{
    "what_happened": "2-3 sentence factual summary. Be specific: names, places, numbers, dates.",
    "why_it_matters": "1 sentence a 10-year-old could understand.",
    "sources": [
        {"outlet": "Reuters", "title": "Article headline", "url": "https://..."},
        {"outlet": "Press TV", "title": "Article headline", "url": "https://..."},
        // Include 3-6 sources from DIFFERENT ownership types
    ],
    "western_frame": "1 sentence: how US/European media frames this",
    "iranian_frame": "1 sentence: how Iranian/allied media frames this",
    "regional_frame": "1 sentence: how Arab/regional media frames this"
}
```

**Important:** Parse the JSON response. If it fails to parse, store the raw text as `what_happened` fallback.

**Parallelization:** Run all cluster requests in parallel using `concurrent.futures.ThreadPoolExecutor(max_workers=10)`.

**Output:** Each cluster gets enriched with `perplexity_research` dict.

#### Stage 3: Grok Social Analyst (`social_analyst.py`)

**What it does:** Gets the social media pulse — what real people and key accounts are saying on X/Twitter.

**Why Grok:** It has access to X/Twitter data natively. It can tell you what's trending, what OSINT accounts are saying, whether a story is being disputed.

**API:** `POST https://api.x.ai/v1/chat/completions`
**Model:** `grok-3-fast` (fast, good at social analysis)

**Prompt for each cluster:**
```
Analyze social media reaction to this event. Return ONLY valid JSON:

Region: {region}
Topic: {theme}
What happened: {perplexity's what_happened summary}

Return:
{
    "social_pulse": "2-3 sentences: what people on social media are saying. Simple language.",
    "confidence": "CONFIRMED / DEVELOPING / DISPUTED / UNVERIFIED",
    "key_reactions": "Notable reactions from officials, journalists, OSINT accounts"
}
```

**Parallelization:** Same as Perplexity — parallel with ThreadPoolExecutor.

**Output:** Each cluster gets `grok_social` dict.

#### Stage 4: Gemini Synthesizer (`synthesizer.py`)

**What it does:** Takes ALL the research (Perplexity facts + Grok social) and writes the final child-friendly summary + maps sources to ownership types.

**Why Gemini:** Best at long-context synthesis and following complex output schemas. It's the "editor" that turns raw research into a readable story.

**API:** `google.generativeai` (deprecated but works) or `google.genai` (new SDK)
**Model:** `gemini-2.5-flash` or `gemini-3.1-pro-preview`

**Prompt (send ALL clusters at once to get a coherent daily picture):**
```
You are writing intelligence briefings that a 10-year-old could understand.

For each event, write a clear summary and identify which news outlets covered it and how.

Return ONLY valid JSON:
{
    "events": [
        {
            "cluster_id": "copy from input",
            "title": "Short punchy title (max 80 chars)",
            "summary": "3-4 sentences. Start with the most important fact. Include specifics (names, places, numbers). End with why it matters. A 10-year-old should understand.",
            "why_it_matters": "1 sentence",
            "confidence": "CONFIRMED/DEVELOPING/DISPUTED/UNVERIFIED",
            "sources": [
                {
                    "outlet": "Reuters",
                    "title": "Their headline",
                    "url": "https://...",
                    "tone": "1 sentence: their angle/framing",
                    "sentiment": 0.0  // -2.0 (very critical) to +2.0 (very supportive)
                }
                // 3-6 sources from DIFFERENT ownership types
            ]
        }
    ],
    "daily_summary": "2-3 paragraph overview of today's most important developments"
}

RULES:
- Write as if explaining to a smart 10-year-old
- NEVER use jargon without explaining it
- Include at least 3 sources per event from different ownership types
- The "tone" field should explain the outlet's angle in plain English

Events to synthesize:
{JSON of all clusters with Perplexity + Grok data}
```

**Output:** Final structured data ready for DB insertion.

#### Stage 5: Save to Supabase

For each event from Gemini's output:

1. Upsert into `story_clusters` (keyed on `cluster_id` which includes the date)
2. For each source in the event, upsert into `source_articles`
3. Look up each source's `outlet_name` in `media_outlets` to get `ownership_type` and `owner_description`
4. If an outlet isn't in `media_outlets`, insert it with `ownership_type = 'unknown'` and flag for manual review

#### Stage 6: End-of-Day Report (`report_writer.py`)

**When:** Runs once at end of day (or manually triggered).

**What it does:** Reads ALL story_clusters + source_articles for today, sends to Gemini with this prompt:

```
Write an end-of-day intelligence report for {date}. This report will be saved permanently and users will read it when browsing historical days of the conflict.

Write for someone who knows nothing about geopolitics. Explain everything.

Today's events:
{all story clusters with their source articles}

Return JSON:
{
    "executive_summary": "3-4 paragraphs summarizing today. What happened, why it matters, what might happen next.",
    "key_developments": ["Development 1 in 1-2 sentences", "Development 2", ...],
    "western_narrative": "What Western media focused on most today",
    "iranian_narrative": "What Iranian media focused on most today",
    "regional_narrative": "What Arab/regional media focused on most today",
    "threat_assessment": "LOW/GUARDED/ELEVATED/HIGH/CRITICAL",
    "looking_ahead": "1-2 sentences: what to watch for tomorrow"
}
```

Save to `daily_reports`.

### 4.4 FastAPI Endpoints

```python
# Trigger pipeline manually
POST /run-pipeline
  Header: X-Pipeline-Secret
  Body: { "run_mode": "manual" }
  Response: { "status": "accepted" }

# Check pipeline progress
GET /pipeline-status
  Response: { "is_running": true/false, "started_at": "..." }

# Fetch GDELT (useful for testing)
GET /fetch-gdelt
  Response: { "raw_events": [...] }

# Health check
GET /health
  Response: { "status": "ok" }
```

### 4.5 Pipeline Execution Notes

- **Lock mechanism:** Use a `pipeline_state` table with `is_running` boolean. Set to `true` SYNCHRONOUSLY in the `/run-pipeline` endpoint (not in the background task) so the frontend can poll immediately.
- **Timeout:** Frontend polls `/pipeline-status` every 3 seconds, gives up after 2 minutes.
- **Error handling:** If any AI call fails, use the data from previous stages as fallback. Don't abort the whole pipeline.
- **Rate limits:** GDELT rate-limits at ~1 request per 5 seconds. Perplexity and Grok have per-minute limits. Use parallel execution but cap at 10 concurrent requests.

---

## 5. FRONTEND (React)

### 5.1 Tech Stack

- **React** (Vite or Next.js)
- **Leaflet.js** for the real map (the JSX prototype uses SVG for simplicity — replace with Leaflet)
- **Supabase JS client** for data fetching
- **Tailwind CSS** for styling (or keep the existing CSS custom properties approach)
- **No other dependencies needed**

### 5.2 Pages / Routes

```
/                    → Main map view (the core product)
/day/:date           → Map view for a specific historical day
/outlet/:name        → Outlet profile page (ownership details)
/figures             → Key figures page (already exists, keep it)
/armies              → Military assets showcase
/reports             → Daily reports archive
/about               → About the project, methodology
```

### 5.3 Main Map View (`/`) — Core Product

**Layout:** Three-column responsive layout.

```
┌──────────────────────────────────────────────────────────┐
│ HEADER: Logo, Day Selector, Live Status                   │
├──────────┬───────────────────────────┬───────────────────┤
│          │                           │                   │
│  LEFT    │        CENTER             │    RIGHT          │
│  PANEL   │         MAP               │    PANEL          │
│          │                           │                   │
│  Event   │   Leaflet map with        │  Perspective      │
│  Feed    │   story hotspots          │  Comparison       │
│  List    │                           │  (opens on        │
│          │   Click hotspot →         │   click)          │
│  Filter  │   opens right panel       │                   │
│  by      │                           │  Shows same       │
│  category│   Size = article count    │  story from       │
│          │   Color = category        │  different         │
│          │                           │  owners            │
│          │                           │                   │
├──────────┴───────────────────────────┴───────────────────┤
│ FOOTER: Stats, Last Updated                               │
└──────────────────────────────────────────────────────────┘
```

**Left Panel — Event Feed:**
- Lists today's story clusters sorted by `event_count` (most covered first)
- Each item shows: category icon + label, short title, region, article count
- Click → selects that story, opens right panel, pans map to location
- Filter buttons at top for each category (Military, Diplomatic, Economic, Humanitarian, Narrative)

**Center — Map:**
- Leaflet with dark basemap (CartoDB dark or Stamen toner)
- Story clusters shown as pulsing circles
- Circle SIZE = `event_count` (bigger = more coverage)
- Circle COLOR = category (red=military, blue=diplomatic, green=economic, orange=humanitarian, purple=narrative)
- Click circle → opens right panel with perspective comparison
- Key locations always shown as small static markers (Tehran, Tel Aviv, etc.)
- On mobile: map is full screen, panels are bottom sheets

**Right Panel — Perspective Comparison (the CORE FEATURE):**

When a story is selected, this panel shows:

1. **Story summary** — The child-friendly 3-4 sentence explanation. Prominent, readable, large text.

2. **"What people are saying online"** — Grok's social pulse in a subtle box.

3. **"The same story, told by different owners"** — THIS IS THE PRODUCT. For each source article:
   - **Outlet name** (bold)
   - **Ownership badge** — color-coded chip showing ownership type (e.g., "Iranian State" in green, "US Corporate" in blue, "Independent" in gray)
   - **Their headline** (italic, linked to original article)
   - **Their angle** — 1 sentence in plain English explaining how they frame it
   - **"Who owns them"** — small text showing the ownership chain

4. **Ownership color key** — small legend at bottom showing what each color means

5. **Confidence indicator** — "Confirmed by multiple sources" or "Story still developing"

**Day Selector (Header):**
- Row of buttons: ALL, DAY 1, DAY 2, DAY 3, etc.
- Clicking a day filters the map and feed to only show that day's events
- Also shows a "📋 Daily Report" link for that day

### 5.4 Outlet Profile Page (`/outlet/:name`)

Static/semi-static page for each major news outlet. Content:

- Outlet name + logo
- **Who owns them** (in big, clear text)
- **Funding model** (state budget? advertising? subscriptions? license fee?)
- **Known editorial lean** (in fair, factual language)
- **Country of origin**
- **Key things to know** (2-3 bullet points)
- **Recent coverage on our map** — last 10 story clusters where this outlet appeared, showing their angle each time

Data comes from `media_outlets` table.

### 5.5 Daily Report Page (`/reports` and `/day/:date`)

Shows the AI-generated end-of-day report for a specific date.

- Executive summary (2-3 paragraphs)
- Key developments (bullet list)
- Narrative comparison (Western vs Iranian vs Regional focus)
- Threat assessment badge
- Link back to that day's map view

### 5.6 Key Figures Page (`/figures`)

Already exists. Keep the current design, ensure data comes from `key_figures` table.

### 5.7 Military Assets Page (`/armies`)

Grouped by country. Each country section shows:
- Flag + country name
- Grid of military assets with images, names, descriptions
- Relevance to current conflict

### 5.8 Design System

**Color palette (keep existing OSINT dark theme):**
```
--bg:      #060d08     (main background)
--bg2:     #0a120c     (panel background)
--green:   #00ff88     (primary accent)
--red:     #ff3366     (military / danger)
--blue:    #3b82f6     (diplomatic)
--purple:  #8b5cf6     (narrative)
--orange:  #f97316     (humanitarian)
--cyan:    #06b6d4     (links, interactive)
--text:    #e0ffe8     (primary text)
--dim:     #00ff8860   (secondary text)
```

**Ownership badge colors:**
```
independent:        #16a34a (green)
western_corporate:  #3b82f6 (blue)
western_public:     #60a5fa (light blue)
israeli_aligned:    #818cf8 (indigo)
iranian_state:      #22c55e (bright green)
iranian_aligned:    #4ade80 (light green)
qatari_state:       #f97316 (orange)
saudi_aligned:      #eab308 (yellow)
russian_state:      #ef4444 (red)
chinese_state:      #dc2626 (dark red)
turkish_state:      #f59e0b (amber)
unknown:            #6b7280 (gray)
```

**Typography:** Monospace for the hacker/intel aesthetic (JetBrains Mono, Fira Code). Use larger sizes for summaries (13-14px) so they're actually readable.

**Popup/panel max width:** 380-420px to fit readable text.

---

## 6. DATA FLOW — Complete Lifecycle

### 6.1 Pipeline Run (happens daily + manually)

```
1. GDELT API → 150 article titles + URLs
2. Classifier → 12 region×theme buckets (e.g., iran/military, israel/diplomatic)
3. Perplexity (parallel, 12 calls) → researched summaries + source URLs per bucket
4. Grok (parallel, 12 calls) → social pulse + confidence per bucket
5. Gemini (1 call, all buckets) → child-friendly summaries + structured source data
6. Supabase write:
   a. Upsert 12 rows into story_clusters
   b. Insert/upsert ~50 rows into source_articles (3-6 per cluster)
   c. Match each source to media_outlets by domain/name
7. End-of-day: Gemini reads full day → writes daily_reports
```

### 6.2 Frontend Load (user opens page)

```
1. Fetch story_clusters for today (or selected day) → populate map + feed
2. User clicks a hotspot → fetch source_articles WHERE cluster_id = X
3. For each source_article, join with media_outlets to get ownership data
4. Display perspective comparison panel
```

### 6.3 Historical Browsing

```
1. User clicks "DAY 2" in header
2. Frontend fetches story_clusters WHERE event_date = '2026-03-03'
3. Map shows that day's hotspots only
4. "Daily Report" link loads daily_reports WHERE report_date = '2026-03-03'
```

---

## 7. CRITICAL IMPLEMENTATION NOTES

### 7.1 Things That Broke Before (Learn From These)

1. **Gemini embedding model:** Use `gemini-embedding-001` for embeddings, NOT generative model names. But for this new architecture, you probably don't need embeddings at all — the keyword classifier is faster and more predictable.

2. **Supabase NUMERIC columns return as strings.** Always `parseFloat()` before using `.toFixed()` or passing to Leaflet.

3. **Pipeline race condition:** The background task takes 6+ seconds to start (slow Python imports). Set `is_running = true` SYNCHRONOUSLY in the HTTP handler, not in the background task. Frontend polls every 3 seconds.

4. **Gemini hallucinates enum values.** Always sanitize AI-generated category/type values against a whitelist before DB insertion. Have a fuzzy mapping for common mistakes (e.g., "military" → "military_security").

5. **GDELT API rate limits** (429 errors). The CSV fallback from `data.gdeltproject.org` uses different infrastructure. Always implement both.

6. **Cluster IDs must be daily, not hourly.** Format: `{region}_{theme}_{YYYY-MM-DD}`. This lets upsert update existing data on re-runs.

### 7.2 Things NOT To Build (Out of Scope for Now)

- Live CCTV feeds
- Instagram/TikTok scraping
- FlightRadar24 integration
- Real-time WebSocket updates
- User accounts or authentication
- Comments or social features

### 7.3 Existing Code to Preserve

- **`gdelt_fetch.py`** — Working GDELT fetcher with PowerShell/httpx/requests/CSV fallback chain. Keep this, it's battle-tested.
- **`config.py`** — Environment variable loader. Keep as-is.
- **`key-figures.html`** — Existing key figures page. Port to React component.
- **Supabase project** — Existing project at `oglmynzhoommjgztvaok.supabase.co`. Add new tables alongside existing ones. Do NOT drop the existing schema.

### 7.4 Media Outlets Seed Data

The agent MUST seed the `media_outlets` table with at least 40 outlets before the pipeline runs. Without this, the ownership feature doesn't work. The outlets should cover:

- **Wire services (independent):** Reuters, AP, AFP
- **US/UK majors:** CNN, Fox News, MSNBC, NYT, Washington Post, BBC, Guardian, FT, Bloomberg
- **Israeli:** Haaretz, Jerusalem Post, Times of Israel, Ynet, i24NEWS
- **Iranian state:** Press TV, IRNA, Fars News, Tasnim, Tehran Times
- **Iranian-aligned:** Al Mayadeen, Al Manar
- **Gulf:** Al Jazeera, Al Arabiya, Arab News, The National (UAE), Gulf News, Middle East Eye
- **Turkish:** TRT World, Daily Sabah, Anadolu Agency
- **Russian:** RT, TASS, Sputnik
- **Chinese:** CGTN, Xinhua, Global Times
- **European:** France24, DW, EuroNews
- **Other:** NHK, Times of India, SCMP

For each: name, domains (array), ownership_type, owner_name, owner_description, funding_source, country, known_bias, editorial_independence.

---

## 8. PROTOTYPE REFERENCE

The file `theater-watch-prototype.jsx` contains a working React prototype with mock data that demonstrates the UX concept:

- SVG-based map with pulsing hotspots (replace with Leaflet in production)
- Left panel event feed with category filtering
- Right panel perspective comparison with ownership badges
- Day selector in header
- Source cards showing outlet name, ownership badge, headline, angle, and ownership chain
- All using the dark OSINT theme

Use this as the UX reference. The data structure in the mock `STORIES` array shows the exact shape the backend should produce.

---

## 9. SUCCESS CRITERIA

The app is working when:

1. A user opens the page and sees 8-12 story hotspots on a map within 2 seconds (no waiting for pipelines)
2. Clicking a hotspot shows the same story covered by 3-6 outlets, each clearly labeled with ownership
3. A user can instantly tell "this outlet is state-funded by Iran" vs "this is an independent wire service"
4. The summary text is understandable by a 10-year-old (no jargon, no acronyms without explanation)
5. Users can browse DAY 1, DAY 2, DAY 3 of the conflict and see how the situation evolved
6. Each day has an AI-generated report that summarizes what happened
7. The entire experience loads fast — data is pre-computed, not generated on page load
