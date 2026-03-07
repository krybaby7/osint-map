import { useState, useEffect, useCallback } from "react"
import { supabase } from "./lib/supabase"
import MapView from "./components/MapView"
import FeedList from "./components/FeedList"
import StoryPanel from "./components/StoryPanel"
import DaySelector from "./components/DaySelector"
import "./index.css"

const BACKEND_URL = "http://127.0.0.1:8000";

export const CATEGORY_META = {
  military_security: { color: "#ff3366", icon: "⚔", label: "Military & Security" },
  diplomatic_political: { color: "#3b82f6", icon: "🤝", label: "Diplomacy & Politics" },
  economic_financial: { color: "#22c55e", icon: "💰", label: "Economy & Trade" },
  societal_humanitarian: { color: "#f97316", icon: "🏥", label: "People & Humanitarian" },
  informational_narrative: { color: "#8b5cf6", icon: "📡", label: "News & Narrative" },
};

export default function App() {
  const [stories, setStories] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [selectedDay, setSelectedDay] = useState(null);
  const [days, setDays] = useState([]);
  const [isPipelineRunning, setIsPipelineRunning] = useState(false);
  const [pipelineElapsed, setPipelineElapsed] = useState(0);
  const [scanStatus, setScanStatus] = useState("");

  // Fetch stories from Supabase
  const fetchData = useCallback(async () => {
    try {
      const { data: clusters, error } = await supabase
        .from("story_clusters")
        .select(`*, source_articles(*)`)
        .order("event_count", { ascending: false });

      if (error) {
        console.error("Supabase fetch error:", error);
        return;
      }

      if (clusters) {
        setStories(clusters);
        const uniqueDays = [...new Set(clusters.map(s => s.event_date))].sort();
        setDays(uniqueDays);
        // Default to latest day (last in sorted array)
        if (!selectedDay && uniqueDays.length > 0) {
          setSelectedDay(uniqueDays[uniqueDays.length - 1]);
        }
        console.log(`Loaded ${clusters.length} stories across ${uniqueDays.length} days`);
      }
    } catch (e) {
      console.error("Error fetching stories", e);
    }
  }, [selectedDay]);

  // Initial load
  useEffect(() => { fetchData(); }, []);

  // Poll pipeline status when running
  useEffect(() => {
    if (!isPipelineRunning) return;
    
    const startTime = Date.now();
    const interval = setInterval(async () => {
      const elapsed = Math.round((Date.now() - startTime) / 1000);
      setPipelineElapsed(elapsed);
      
      try {
        const res = await fetch(`${BACKEND_URL}/pipeline-status`);
        if (res.ok) {
          const status = await res.json();
          if (!status.is_running) {
            setIsPipelineRunning(false);
            setPipelineElapsed(0);
            setScanStatus("Complete! Loading results...");
            // Reset selectedDay so fetchData picks the latest day
            setSelectedDay(null);
            // Small delay for Supabase to propagate
            await new Promise(r => setTimeout(r, 1500));
            await fetchData();
            setScanStatus("");
          }
        }
      } catch (e) {
        console.warn("Status poll error:", e.message);
      }
      
      // Timeout after 3 minutes
      if (elapsed > 180) {
        setIsPipelineRunning(false);
        setScanStatus("Pipeline timed out. Check backend logs.");
        await fetchData();
      }
    }, 3000);
    
    return () => clearInterval(interval);
  }, [isPipelineRunning, fetchData]);

  // Realtime subscription for live updates
  useEffect(() => {
    const channel = supabase.channel('schema-db-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'story_clusters' }, fetchData)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'source_articles' }, fetchData)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [fetchData]);

  // Trigger pipeline
  const triggerPipeline = async () => {
    if (isPipelineRunning) return;
    
    setScanStatus("Triggering pipeline...");
    setIsPipelineRunning(true);
    setPipelineElapsed(0);
    
    try {
      const res = await fetch(`${BACKEND_URL}/run-pipeline`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json', 
          'X-Pipeline-Secret': 'dev-secret-123' 
        },
        body: JSON.stringify({ run_mode: "manual" })
      });
      
      if (!res.ok) {
        throw new Error(`Backend returned ${res.status}`);
      }
      
      setScanStatus("Pipeline running...");
    } catch (e) {
      console.error("Pipeline trigger failed:", e);
      setScanStatus("Failed to reach backend. Is uvicorn running?");
      setIsPipelineRunning(false);
    }
  };

  const selectedStory = stories.find(s => s.cluster_id === selectedId);

  return (
    <div style={{
      height: "100vh", width: "100vw", display: "flex", flexDirection: "column",
      background: "#060d08", color: "#00ff88", overflow: "hidden"
    }}>
      {/* Header */}
      <div style={{
        padding: "10px 16px", borderBottom: "1px solid #00ff8815",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        background: "#060d08ee", backdropFilter: "blur(10px)", flexShrink: 0,
        zIndex: 1000
      }}>
        <div>
          <div style={{
            fontSize: 15, fontWeight: 700, letterSpacing: 4,
            background: "linear-gradient(135deg, #00ff88, #00aa55)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
          }}>◈ THEATER WATCH</div>
          <div style={{ fontSize: 8, color: "#00ff8850", letterSpacing: 2, marginTop: 1 }}>
            WHO OWNS THE NEWS · EVERY SIDE OF EVERY STORY
          </div>
        </div>

        <DaySelector days={days} selected={selectedDay} onSelect={setSelectedDay} />

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {/* Pipeline trigger button */}
          <button 
            onClick={triggerPipeline}
            disabled={isPipelineRunning}
            style={{
              padding: "6px 14px", borderRadius: 3, fontSize: 10, fontFamily: "monospace",
              letterSpacing: 1, cursor: isPipelineRunning ? "not-allowed" : "pointer",
              background: isPipelineRunning ? "#f9731610" : "rgba(0, 255, 136, 0.06)",
              border: `1px solid ${isPipelineRunning ? "#f9731640" : "#00ff8830"}`,
              color: isPipelineRunning ? "#f97316" : "#00ff88",
              fontWeight: 700, display: "flex", alignItems: "center", gap: 6,
              opacity: isPipelineRunning ? 0.7 : 1,
            }}
          >
            {isPipelineRunning ? (
              <>
                <span style={{
                  display: "inline-block", width: 10, height: 10,
                  border: "2px solid #f9731640", borderTopColor: "#f97316",
                  borderRadius: "50%", animation: "spin 0.8s linear infinite",
                }} />
                RUNNING ({pipelineElapsed}s)
              </>
            ) : (
              <>⟳ SCAN ALL SOURCES</>
            )}
          </button>
          
          {/* Status indicator */}
          {isPipelineRunning ? (
            <div style={{
              fontSize: 9, padding: "4px 10px", borderRadius: 3,
              border: "1px solid #f9731640", color: "#f97316",
              background: "#f9731610", fontWeight: 700, letterSpacing: 1,
            }}>⚙ PIPELINE</div>
          ) : (
            <div style={{
              fontSize: 9, padding: "4px 10px", borderRadius: 3,
              border: "1px solid #22c55e40", color: "#22c55e",
              background: "#22c55e10", fontWeight: 700, letterSpacing: 1,
            }}>● LIVE</div>
          )}
        </div>
      </div>
      
      {/* Status bar (shows during pipeline) */}
      {scanStatus && (
        <div style={{
          padding: "4px 16px", background: "#0a120c", borderBottom: "1px solid #00ff8815",
          fontSize: 9, color: "#00ff8860", letterSpacing: 1,
        }}>{scanStatus}</div>
      )}

      {/* Main content */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>

        {/* Left panel: Feed */}
        <div style={{
          width: 320, borderRight: "1px solid #00ff8815", display: "flex", flexDirection: "column",
          background: "#060d08", zIndex: 100
        }}>
          <div style={{ padding: "10px 12px", borderBottom: "1px solid #00ff8815" }}>
            <div style={{ fontSize: 9, letterSpacing: 2, color: "#00ff8860", fontWeight: 700 }}>
              ◈ EVENTS FEED
            </div>
            <div style={{ fontSize: 8, color: "#00ff8830", marginTop: 2 }}>
              Click any event to see how different news owners cover it
            </div>
          </div>
          <FeedList stories={stories} selectedId={selectedId} onSelect={setSelectedId} selectedDay={selectedDay} />
        </div>

        {/* Center: Map */}
        <div style={{ flex: 1, position: "relative" }}>
          <MapView stories={stories} selectedId={selectedId} onSelect={setSelectedId} selectedDay={selectedDay} />

          {!selectedId && stories.length === 0 && !isPipelineRunning && (
            <div style={{
              position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)",
              padding: "20px 30px", background: "#060d08dd", border: "1px solid #00ff8820",
              borderRadius: 6, fontSize: 12, color: "#00ff8860", letterSpacing: 1, textAlign: "center",
              zIndex: 500, maxWidth: 400,
            }}>
              <div style={{ marginBottom: 8, fontSize: 14, color: "#00ff88" }}>No events loaded</div>
              Click <b>SCAN ALL SOURCES</b> to fetch and analyze today's news
            </div>
          )}

          {!selectedId && stories.length > 0 && (
            <div style={{
              position: "absolute", bottom: 16, left: "50%", transform: "translateX(-50%)",
              padding: "8px 16px", background: "#060d08dd", border: "1px solid #00ff8820",
              borderRadius: 6, fontSize: 10, color: "#00ff8860", letterSpacing: 1, zIndex: 500
            }}>
              Click a hotspot on the map to see the story from every angle
            </div>
          )}

          {/* Category legend */}
          <div style={{
            position: "absolute", bottom: 16, right: 16, padding: "10px 12px",
            background: "#060d08dd", border: "1px solid #00ff8815", borderRadius: 6, zIndex: 500
          }}>
            {Object.entries(CATEGORY_META).map(([key, val]) => (
              <div key={key} style={{
                display: "flex", alignItems: "center", gap: 8,
                fontSize: 9, color: "#c0e8d0", marginBottom: 4,
              }}>
                <div style={{
                  width: 8, height: 8, borderRadius: "50%",
                  background: val.color + "30", border: `1.5px solid ${val.color}`,
                }} />
                {val.icon} {val.label}
              </div>
            ))}
          </div>
        </div>

        {/* Right panel: Story detail */}
        {selectedStory && (
          <StoryPanel story={selectedStory} onClose={() => setSelectedId(null)} />
        )}
      </div>
    </div>
  )
}
