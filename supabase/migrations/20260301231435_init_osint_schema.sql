-- Create ENUM types for statuses
CREATE TYPE event_category AS ENUM ('CONFLICT', 'DIPLOMATIC', 'NUCLEAR', 'CUSTOM', 'AI INTEL', 'ATTACKED LOCATION');
CREATE TYPE airport_status AS ENUM ('Normal', 'Restricted', 'Closed');
CREATE TYPE threat_level AS ENUM ('LOW', 'GUARDED', 'ELEVATED', 'HIGH', 'CRITICAL');

-- Events (GDELT, Attacked Places, AI Intel)
CREATE TABLE IF NOT EXISTS public.events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    summary TEXT,
    source_url TEXT,
    category event_category NOT NULL,
    lat NUMERIC(9, 6),
    lng NUMERIC(9, 6),
    event_timestamp TIMESTAMPTZ DEFAULT now(),
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(title) -- Basic deduplication
);

-- NASA FIRMS Thermal Anomalies
CREATE TABLE IF NOT EXISTS public.thermal_anomalies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lat NUMERIC(9, 6) NOT NULL,
    lng NUMERIC(9, 6) NOT NULL,
    frp NUMERIC(8, 2) NOT NULL,
    brightness NUMERIC(8, 2),
    confidence TEXT,
    acquisition_time TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(lat, lng, acquisition_time) -- Deduplication
);

-- Airports status
CREATE TABLE IF NOT EXISTS public.airports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    code VARCHAR(3) UNIQUE NOT NULL, -- IATA code
    lat NUMERIC(9, 6) NOT NULL,
    lng NUMERIC(9, 6) NOT NULL,
    status airport_status DEFAULT 'Normal',
    cancellations_pct INTEGER DEFAULT 0,
    arrivals_24h INTEGER DEFAULT 0,
    departures_24h INTEGER DEFAULT 0,
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Aircraft (OpenSky Live Data)
-- Since this is live and transient, we might want to just store the latest snapshots
CREATE TABLE IF NOT EXISTS public.aircraft_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hex VARCHAR(6) NOT NULL,
    callsign VARCHAR(8),
    type VARCHAR(20), -- tanker, awacs, cargo, isr, israeli
    airframe VARCHAR(50),
    lat NUMERIC(9, 6),
    lng NUMERIC(9, 6),
    altitude INTEGER,
    speed INTEGER,
    heading INTEGER,
    snapshot_time TIMESTAMPTZ DEFAULT now(),
    UNIQUE(hex, snapshot_time)
);

-- Social Intel (Twitter/X posts)
CREATE TABLE IF NOT EXISTS public.social_intel (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id VARCHAR(50) UNIQUE NOT NULL,
    handle VARCHAR(50) NOT NULL,
    text TEXT NOT NULL,
    post_time TIMESTAMPTZ NOT NULL,
    source_url TEXT,
    has_media BOOLEAN DEFAULT false,
    is_highlighted BOOLEAN DEFAULT false,
    lat NUMERIC(9, 6),
    lng NUMERIC(9, 6),
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Strategic Assessments (Gemini output)
CREATE TABLE IF NOT EXISTS public.strategic_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    threat_level INTEGER CHECK (threat_level BETWEEN 1 AND 5),
    threat_label threat_level,
    executive_summary TEXT NOT NULL,
    military_situation TEXT,
    diplomatic_status TEXT,
    nuclear_assessment TEXT,
    key_developments JSONB DEFAULT '[]'::jsonb,
    watch_items JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS (Row Level Security) - allow public read for the map, backend writes
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.thermal_anomalies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.airports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aircraft_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_intel ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.strategic_assessments ENABLE ROW LEVEL SECURITY;

-- Create policies for public read access
CREATE POLICY "Allow public read access to events" ON public.events FOR SELECT USING (true);
CREATE POLICY "Allow public read access to thermal_anomalies" ON public.thermal_anomalies FOR SELECT USING (true);
CREATE POLICY "Allow public read access to airports" ON public.airports FOR SELECT USING (true);
CREATE POLICY "Allow public read access to aircraft_snapshots" ON public.aircraft_snapshots FOR SELECT USING (true);
CREATE POLICY "Allow public read access to social_intel" ON public.social_intel FOR SELECT USING (true);
CREATE POLICY "Allow public read access to strategic_assessments" ON public.strategic_assessments FOR SELECT USING (true);

-- Insert seed data for airports
INSERT INTO public.airports (name, code, lat, lng) VALUES
('Ben Gurion', 'TLV', 32.0094, 34.8856),
('Tehran Imam Khomeini', 'IKA', 35.4161, 51.1522),
('Baghdad', 'BGW', 33.2625, 44.2346),
('Amman', 'AMM', 31.7225, 35.9933),
('Beirut', 'BEY', 33.8211, 35.4883)
ON CONFLICT (code) DO NOTHING;
