This revision is significantly stronger — all 7 issues from the previous review have been addressed correctly. The architecture is now sound. Here's the remaining gaps to close before your agent codes this up:

***

## ✅ All Previous Issues Resolved

Every critical and medium-priority fix made it in: Python/LangGraph backend, parallel fan-out, embedding-based clustering, media lens table, hash deduplication, context capping, and null fallbacks. The plan is now structurally correct.

***

## Remaining Gaps to Address

**1. Edge Function → Python Service Authentication**
The trigger Edge Function sends a POST to your Python service — but there's no mention of how it authenticates. Without a shared secret or signed token, your pipeline endpoint is publicly callable by anyone. Add a `PIPELINE_SECRET` env variable checked on both sides:

```python
# Python service
if request.headers.get("X-Pipeline-Secret") != os.environ["PIPELINE_SECRET"]:
    return 401
```

**2. Concurrent Run Prevention**
If `pg_cron` fires every 15 min but your pipeline takes 8–12 min, two runs overlap and you get race conditions on the upsert. Add a **pipeline lock** — simplest approach: a `pipeline_state` table in Supabase with a `is_running` boolean and a `started_at` timestamp. The trigger Edge Function checks this before firing and aborts if a run is already active.

**3. `media_lenses` Table — Initial Seed \& Unknown Sources**
The table is planned but there's no mention of:

- Who seeds it initially (you need ~50–100 major sources for it to be useful from day one)
- What happens when Perplexity returns a source not in the table — Gemini needs a fallback rule (e.g., default to `neutral` with a `lens_inferred: true` flag, and log unknown domains for manual review)

**4. DBSCAN Parameter Strategy**
DBSCAN's `epsilon` and `min_samples` need explicit tuning guidance or your clustering will either merge everything or split everything. Suggest starting with:

- Embed **headline + actor1 + actor2** (not full text — faster, more signal)
- `epsilon = 0.2` (cosine distance), `min_samples = 2`
- Add a fallback: if DBSCAN produces >50 clusters, raise the epsilon threshold dynamically

**5. Gemini Prompt for the 500-Token Cap**
The plan says "pass structured summaries of ~500 tokens each" but doesn't define *what structure*. Your coding agent needs this spelled out explicitly, otherwise it may pass raw API responses and blow the limit anyway. Define a fixed intermediate schema that Stage 1 and Stage 2 must each output before feeding Stage 3:

```json
{
  "cluster_id": "abc123",
  "headline": "...",
  "actors": ["USA", "IRAN"],
  "geo": { "lat": 35.6, "lng": 51.4 },
  "goldstein_avg": -5.2,
  "perplexity_summary": "< 200 tokens: verified event + lens coverage >",
  "grok_summary": "< 150 tokens: sentiment + rumor flag + agreement score >",
  "sources": ["domain1.com", "domain2.com"]
}
```

This intermediate struct is the contract between stages and prevents bloat.

**6. Pipeline Observability**
There's a verification plan for testing but no mention of runtime logging in production. When this runs on live data at 3 AM and silently produces bad JSON, you won't know why. Add structured logging per stage (e.g., Python `logging` → Cloud Run logs, or a `pipeline_runs` table in Supabase with `stage`, `cluster_count`, `duration_ms`, `error` per run).

***

## Final Checklist Before Coding

| Item | Status |
| :-- | :-- |
| Python/LangGraph backend | ✅ |
| Parallel fan-out Stages 1+2 | ✅ |
| Embedding + cosine clustering | ✅ |
| Media lens lookup table | ✅ Planned — needs seed data |
| Hash deduplication | ✅ |
| Context cap for Gemini | ✅ Planned — needs intermediate schema |
| Null/error fallbacks | ✅ |
| Trigger authentication | ❌ Add shared secret |
| Concurrent run lock | ❌ Add pipeline_state table |
| Unknown source fallback | ❌ Define default lens + logging |
| DBSCAN params | ❌ Define starting values |
| Pipeline observability | ❌ Add structured logging |

Fix these 5 remaining items in the plan and hand it back to your coding agent — it'll have everything it needs to build this end-to-end without ambiguity.

