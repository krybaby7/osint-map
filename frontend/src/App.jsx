import { useState, useEffect } from "react"
import { supabase } from "./lib/supabase"
import MapView from "./components/MapView"
import FeedList from "./components/FeedList"
import StoryPanel from "./components/StoryPanel"
import DaySelector from "./components/DaySelector"
import "./index.css"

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
  const [report, setReport] = useState(null);

  // Poll pipeline status
  useEffect(() => {
    const checkPipeline = async () => {
      try {
        const { data } = await supabase.from('pipeline_state').select('is_running').eq('id', 1).single();
        if (data) setIsPipelineRunning(data.is_running);
      } catch (e) { console.error(e) }
    };
    checkPipeline();
    const interval = setInterval(checkPipeline, 5000);
    return () => clearInterval(interval);
  }, []);

  // Fetch data
  const fetchData = async () => {
    try {
      const { data: clusters } = await supabase
        .from("story_clusters")
        .select(`*, source_articles(*)`)
        .order("event_count", { ascending: false });

      if (clusters) {
        setStories(clusters);
        const uniqueDays = [...new Set(clusters.map(s => s.event_date))].sort().reverse();
        setDays(uniqueDays);
        if (!selectedDay && uniqueDays.length > 0) {
          setSelectedDay(uniqueDays[0]);
        }
      }
    } catch (e) {
      console.error("Error fetching stories", e);
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedDay]); // Actually we fetch all dates, but we can refetch on day change if needed.

  // Realtime subscription
  useEffect(() => {
    const channel = supabase.channel('schema-db-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'story_clusters' }, fetchData)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'source_articles' }, fetchData)
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [selectedDay]);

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
          {isPipelineRunning ? (
            <div style={{
              fontSize: 9, padding: "4px 10px", borderRadius: 3,
              border: "1px solid #f9731640", color: "#f97316",
              background: "#f9731610", fontWeight: 700, letterSpacing: 1,
              animation: "pulse 2s infinite"
            }}>⚙ PIPELINE RUNNING</div>
          ) : (
            <div style={{
              fontSize: 9, padding: "4px 10px", borderRadius: 3,
              border: "1px solid #22c55e40", color: "#22c55e",
              background: "#22c55e10", fontWeight: 700, letterSpacing: 1,
            }}>● LIVE</div>
          )}
        </div>
      </div>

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

          {/* Map instruction overlay */}
          {!selectedId && (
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
