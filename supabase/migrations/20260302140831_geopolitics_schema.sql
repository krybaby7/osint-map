-- Supabase Migration: Geopolitics Schema

-- 1. Create ENUMs
CREATE TYPE map_layer_type AS ENUM (
    'military_security', 
    'diplomatic_political', 
    'economic_financial', 
    'societal_humanitarian', 
    'informational_narrative'
);

CREATE TYPE media_lens_type AS ENUM (
    'western', 
    'iranian', 
    'regional_arab', 
    'neutral', 
    'global_south'
);

-- 2. Create media_lenses lookup table
CREATE TABLE IF NOT EXISTS public.media_lenses (
    domain VARCHAR(255) PRIMARY KEY,
    lens media_lens_type NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Seed media_lenses with initial major sources
INSERT INTO public.media_lenses (domain, lens) VALUES
-- Western/US-Israel Aligned
('nytimes.com', 'western'), ('washingtonpost.com', 'western'), ('wsj.com', 'western'), 
('foxnews.com', 'western'), ('cnn.com', 'western'), ('bbc.com', 'western'), 
('theguardian.com', 'western'), ('telegraph.co.uk', 'western'), ('reuters.com', 'neutral'),
('apnews.com', 'neutral'), ('afp.com', 'neutral'), ('bloomberg.com', 'western'),
('jpost.com', 'western'), ('timesofisrael.com', 'western'), ('haaretz.com', 'western'),
('ynetnews.com', 'western'), ('politico.com', 'western'), ('axios.com', 'western'),
-- Iranian/State-Aligned
('presstv.ir', 'iranian'), ('irna.ir', 'iranian'), ('farsnews.ir', 'iranian'),
('tasnimnews.com', 'iranian'), ('tehrantimes.com', 'iranian'), ('khamenei.ir', 'iranian'),
('almanar.com.lb', 'iranian'), ('almayadeen.net', 'iranian'), ('sana.sy', 'iranian'),
-- Regional Arab/Islamic
('aljazeera.com', 'regional_arab'), ('alarabiya.net', 'regional_arab'), ('thenationalnews.com', 'regional_arab'),
('gulfnews.com', 'regional_arab'), ('arabnews.com', 'regional_arab'), ('middleeasteye.net', 'regional_arab'),
('dailysabah.com', 'regional_arab'), ('hurriyetdailynews.com', 'regional_arab'), ('trtworld.com', 'regional_arab'),
-- Neutral / International / Global South
('scmp.com', 'global_south'), ('globaltimes.cn', 'global_south'), ('xinhuanet.com', 'global_south'),
('rt.com', 'global_south'), ('sputniknews.com', 'global_south'), ('tass.com', 'global_south'),
('thehindu.com', 'global_south'), ('timesofindia.indiatimes.com', 'global_south'), ('aljazeera.net', 'regional_arab')
ON CONFLICT (domain) DO NOTHING;


-- 3. Create Geopolitical Events table
CREATE TABLE IF NOT EXISTS public.geopolitical_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cluster_id VARCHAR(255) UNIQUE NOT NULL, -- hash of actor1+actor2+geo+date_bucket
    headline TEXT NOT NULL,
    summary TEXT,
    actors JSONB DEFAULT '[]'::jsonb, -- array of strings
    lat NUMERIC(9, 6),
    lng NUMERIC(9, 6),
    goldstein_avg NUMERIC(8, 2),
    layers map_layer_type[] DEFAULT '{}',
    lenses JSONB DEFAULT '{}'::jsonb, -- { "western": { "sentiment": -1.5, "summary": "...", "covered": true }, ... }
    cross_lens_agreement_score NUMERIC(5, 2), -- 0 to 100 percentage
    event_timestamp TIMESTAMPTZ DEFAULT now(),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Alter Strategic Assessments table to support the new framework
ALTER TABLE public.strategic_assessments 
ADD COLUMN IF NOT EXISTS todays_snapshot JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS narrative_divergence JSONB DEFAULT '{}'::jsonb;

-- 5. Create Pipeline Run Lock and Logging Tables
CREATE TABLE IF NOT EXISTS public.pipeline_state (
    id INTEGER PRIMARY KEY DEFAULT 1, -- single row table
    is_running BOOLEAN DEFAULT false,
    started_at TIMESTAMPTZ
);

-- Insert initial row if not exists
INSERT INTO public.pipeline_state (id, is_running) VALUES (1, false) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.pipeline_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stage VARCHAR(50) NOT NULL,
    cluster_count INTEGER DEFAULT 0,
    duration_ms INTEGER,
    status VARCHAR(50) DEFAULT 'success', -- success, error, partial_failure
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 6. Enable RLS and Create Policies
ALTER TABLE public.media_lenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.geopolitical_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipeline_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pipeline_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read access to media_lenses" ON public.media_lenses FOR SELECT USING (true);
CREATE POLICY "Allow public read access to geopolitical_events" ON public.geopolitical_events FOR SELECT USING (true);
-- Pipeline state and runs should ideally be backend only, but we'll allow public read for now if needed by admin dashboard
CREATE POLICY "Allow public read access to pipeline_state" ON public.pipeline_state FOR SELECT USING (true);
CREATE POLICY "Allow public read access to pipeline_runs" ON public.pipeline_runs FOR SELECT USING (true);
