import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import DaySelector from "../components/DaySelector";
import FeedList from "../components/FeedList";
import LiveTrafficPanel from "../components/LiveTrafficPanel";
import MapView from "../components/MapView";
import StoryPanel from "../components/StoryPanel";
import { CATEGORY_META } from "../lib/categoryMeta";
import { supabase } from "../lib/supabase";

const BACKEND_URL = "http://127.0.0.1:8000";
const LIVE_TRAFFIC_POLL_MS = 25000;
const DEFAULT_TRAFFIC_BOUNDS = {
  south: 12,
  west: 20,
  north: 46,
  east: 66,
};

export default function Dashboard() {
  const [stories, setStories] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [selectedDay, setSelectedDay] = useState(null);
  const [days, setDays] = useState([]);
  const [isPipelineRunning, setIsPipelineRunning] = useState(false);
  const [pipelineElapsed, setPipelineElapsed] = useState(0);
  const [scanStatus, setScanStatus] = useState("");
  const [mapBounds, setMapBounds] = useState(DEFAULT_TRAFFIC_BOUNDS);
  const [trafficLayers, setTrafficLayers] = useState({ flights: true, vessels: true });
  const [isTrafficLoading, setIsTrafficLoading] = useState(false);
  const [liveTraffic, setLiveTraffic] = useState({
    flights: [],
    vessels: [],
    status: {
      flights: { configured: false },
      vessels: { configured: false },
    },
    generatedAt: null,
    error: null,
  });

  const fetchData = useCallback(async () => {
    try {
      const { data: clusters, error } = await supabase
        .from("story_clusters")
        .select("*, source_articles(*)")
        .order("event_count", { ascending: false });

      if (error) {
        console.error("Supabase fetch error:", error);
        return;
      }

      if (clusters) {
        setStories(clusters);
        const uniqueDays = [...new Set(clusters.map((story) => story.event_date))].sort();
        setDays(uniqueDays);
        if (!selectedDay && uniqueDays.length > 0) {
          setSelectedDay(uniqueDays[uniqueDays.length - 1]);
        }
      }
    } catch (error) {
      console.error("Error fetching stories", error);
    }
  }, [selectedDay]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!isPipelineRunning) return undefined;

    const startTime = Date.now();
    const interval = setInterval(async () => {
      const elapsed = Math.round((Date.now() - startTime) / 1000);
      setPipelineElapsed(elapsed);

      try {
        const response = await fetch(`${BACKEND_URL}/pipeline-status`);
        if (response.ok) {
          const status = await response.json();
          if (!status.is_running) {
            setIsPipelineRunning(false);
            setPipelineElapsed(0);
            setScanStatus("Complete. Loading results...");
            setSelectedDay(null);
            await new Promise((resolve) => setTimeout(resolve, 1500));
            await fetchData();
            setScanStatus("");
          }
        }
      } catch (error) {
        console.warn("Status poll error:", error.message);
      }

      if (elapsed > 180) {
        setIsPipelineRunning(false);
        setScanStatus("Pipeline timed out. Check backend logs.");
        await fetchData();
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [isPipelineRunning, fetchData]);

  useEffect(() => {
    const channel = supabase
      .channel("schema-db-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "story_clusters" }, fetchData)
      .on("postgres_changes", { event: "*", schema: "public", table: "source_articles" }, fetchData)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchData]);

  useEffect(() => {
    let cancelled = false;

    const loadTraffic = async () => {
      setIsTrafficLoading(true);
      try {
        const params = new URLSearchParams({
          south: String(mapBounds.south),
          west: String(mapBounds.west),
          north: String(mapBounds.north),
          east: String(mapBounds.east),
        });
        const response = await fetch(`${BACKEND_URL}/live-traffic?${params.toString()}`);
        if (!response.ok) {
          throw new Error(`Backend returned ${response.status}`);
        }

        const payload = await response.json();
        if (cancelled) return;

        setLiveTraffic({
          flights: Array.isArray(payload.flights) ? payload.flights : [],
          vessels: Array.isArray(payload.vessels) ? payload.vessels : [],
          status: payload.status || {
            flights: { configured: false },
            vessels: { configured: false },
          },
          generatedAt: payload.generated_at || null,
          error: null,
        });
      } catch (error) {
        console.error("Live traffic fetch failed:", error);
        if (cancelled) return;
        setLiveTraffic((current) => ({
          ...current,
          error: error.message || "Failed to load live traffic",
        }));
      } finally {
        if (!cancelled) {
          setIsTrafficLoading(false);
        }
      }
    };

    loadTraffic();
    const interval = setInterval(loadTraffic, LIVE_TRAFFIC_POLL_MS);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [mapBounds]);

  const triggerPipeline = async () => {
    if (isPipelineRunning) return;

    setScanStatus("Triggering pipeline...");
    setIsPipelineRunning(true);
    setPipelineElapsed(0);

    try {
      const response = await fetch(`${BACKEND_URL}/run-pipeline`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Pipeline-Secret": "dev-secret-123",
        },
        body: JSON.stringify({ run_mode: "manual" }),
      });

      if (!response.ok) {
        throw new Error(`Backend returned ${response.status}`);
      }

      setScanStatus("Pipeline running...");
    } catch (error) {
      console.error("Pipeline trigger failed:", error);
      setScanStatus("Failed to reach backend. Is uvicorn running?");
      setIsPipelineRunning(false);
    }
  };

  const handleBoundsChange = useCallback((nextBounds) => {
    setMapBounds((current) => {
      const sameBounds = Object.keys(current).every(
        (key) => Math.abs(current[key] - nextBounds[key]) < 0.05,
      );
      return sameBounds ? current : nextBounds;
    });
  }, []);

  const toggleTrafficLayer = useCallback((layerKey) => {
    setTrafficLayers((current) => ({
      ...current,
      [layerKey]: !current[layerKey],
    }));
  }, []);

  const selectedStory = stories.find((story) => story.cluster_id === selectedId);
  const trafficCount = liveTraffic.flights.length + liveTraffic.vessels.length;

  return (
    <div
      style={{
        height: "100vh",
        width: "100vw",
        display: "flex",
        flexDirection: "column",
        background: "#060d08",
        color: "#00ff88",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          padding: "10px 16px",
          borderBottom: "1px solid #00ff8815",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "#060d08ee",
          backdropFilter: "blur(10px)",
          flexShrink: 0,
          zIndex: 1000,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 15,
              fontWeight: 700,
              letterSpacing: 4,
              background: "linear-gradient(135deg, #00ff88, #00aa55)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            THEATER WATCH
          </div>
          <div style={{ fontSize: 8, color: "#00ff8850", letterSpacing: 2, marginTop: 1 }}>
            LIVE OSINT MAP - STORIES, FLIGHTS, AND MARITIME TRAFFIC
          </div>
        </div>

        <DaySelector days={days} selected={selectedDay} onSelect={setSelectedDay} />

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Link
            to="/media-library"
            style={{
              padding: "6px 14px",
              borderRadius: 3,
              fontSize: 10,
              fontFamily: "monospace",
              letterSpacing: 1,
              textDecoration: "none",
              background: "rgba(6, 182, 212, 0.08)",
              border: "1px solid #06b6d440",
              color: "#67e8f9",
              fontWeight: 700,
            }}
          >
            MEDIA LIBRARY
          </Link>

          <div
            style={{
              fontSize: 9,
              padding: "4px 10px",
              borderRadius: 3,
              border: "1px solid #06b6d440",
              color: "#06b6d4",
              background: "#06b6d410",
              fontWeight: 700,
              letterSpacing: 1,
            }}
          >
            TRACKS {trafficCount}
          </div>

          <button
            onClick={triggerPipeline}
            disabled={isPipelineRunning}
            style={{
              padding: "6px 14px",
              borderRadius: 3,
              fontSize: 10,
              fontFamily: "monospace",
              letterSpacing: 1,
              cursor: isPipelineRunning ? "not-allowed" : "pointer",
              background: isPipelineRunning ? "#f9731610" : "rgba(0, 255, 136, 0.06)",
              border: `1px solid ${isPipelineRunning ? "#f9731640" : "#00ff8830"}`,
              color: isPipelineRunning ? "#f97316" : "#00ff88",
              fontWeight: 700,
              display: "flex",
              alignItems: "center",
              gap: 6,
              opacity: isPipelineRunning ? 0.7 : 1,
            }}
          >
            {isPipelineRunning ? (
              <>
                <span
                  style={{
                    display: "inline-block",
                    width: 10,
                    height: 10,
                    border: "2px solid #f9731640",
                    borderTopColor: "#f97316",
                    borderRadius: "50%",
                    animation: "spin 0.8s linear infinite",
                  }}
                />
                RUNNING ({pipelineElapsed}s)
              </>
            ) : (
              <>SCAN ALL SOURCES</>
            )}
          </button>

          {isPipelineRunning ? (
            <div
              style={{
                fontSize: 9,
                padding: "4px 10px",
                borderRadius: 3,
                border: "1px solid #f9731640",
                color: "#f97316",
                background: "#f9731610",
                fontWeight: 700,
                letterSpacing: 1,
              }}
            >
              PIPELINE
            </div>
          ) : (
            <div
              style={{
                fontSize: 9,
                padding: "4px 10px",
                borderRadius: 3,
                border: "1px solid #22c55e40",
                color: "#22c55e",
                background: "#22c55e10",
                fontWeight: 700,
                letterSpacing: 1,
              }}
            >
              LIVE
            </div>
          )}
        </div>
      </div>

      {scanStatus && (
        <div
          style={{
            padding: "4px 16px",
            background: "#0a120c",
            borderBottom: "1px solid #00ff8815",
            fontSize: 9,
            color: "#00ff8860",
            letterSpacing: 1,
          }}
        >
          {scanStatus}
        </div>
      )}

      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
        <div
          style={{
            width: 320,
            borderRight: "1px solid #00ff8815",
            display: "flex",
            flexDirection: "column",
            background: "#060d08",
            zIndex: 100,
          }}
        >
          <div style={{ padding: "10px 12px", borderBottom: "1px solid #00ff8815" }}>
            <div style={{ fontSize: 9, letterSpacing: 2, color: "#00ff8860", fontWeight: 700 }}>
              EVENTS FEED
            </div>
            <div style={{ fontSize: 8, color: "#00ff8830", marginTop: 2 }}>
              Click a story to compare narratives, or use the traffic panel to toggle air and maritime
              overlays.
            </div>
          </div>
          <FeedList
            stories={stories}
            selectedId={selectedId}
            onSelect={setSelectedId}
            selectedDay={selectedDay}
          />
        </div>

        <div style={{ flex: 1, position: "relative" }}>
          <MapView
            stories={stories}
            selectedId={selectedId}
            onSelect={setSelectedId}
            selectedDay={selectedDay}
            flights={liveTraffic.flights}
            vessels={liveTraffic.vessels}
            trafficLayers={trafficLayers}
            onBoundsChange={handleBoundsChange}
          />

          <LiveTrafficPanel
            layers={trafficLayers}
            onToggleLayer={toggleTrafficLayer}
            flightsCount={liveTraffic.flights.length}
            vesselsCount={liveTraffic.vessels.length}
            status={liveTraffic.status}
            lastUpdated={liveTraffic.generatedAt}
            isLoading={isTrafficLoading}
            error={liveTraffic.error}
          />

          {!selectedId && stories.length === 0 && !isPipelineRunning && (
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                padding: "20px 30px",
                background: "#060d08dd",
                border: "1px solid #00ff8820",
                borderRadius: 6,
                fontSize: 12,
                color: "#00ff8860",
                letterSpacing: 1,
                textAlign: "center",
                zIndex: 500,
                maxWidth: 420,
              }}
            >
              <div style={{ marginBottom: 8, fontSize: 14, color: "#00ff88" }}>No story clusters loaded</div>
              Click <b>SCAN ALL SOURCES</b> to fetch the latest narrative layer. Live flight and maritime
              overlays will keep polling separately.
            </div>
          )}

          {!selectedId && stories.length > 0 && (
            <div
              style={{
                position: "absolute",
                bottom: 16,
                left: "50%",
                transform: "translateX(-50%)",
                padding: "8px 16px",
                background: "#060d08dd",
                border: "1px solid #00ff8820",
                borderRadius: 6,
                fontSize: 10,
                color: "#00ff8860",
                letterSpacing: 1,
                zIndex: 500,
              }}
            >
              Click a hotspot for narrative context, or open a flight or vessel marker for live movement
              details.
            </div>
          )}

          <div
            style={{
              position: "absolute",
              bottom: 16,
              right: 16,
              padding: "10px 12px",
              background: "#060d08dd",
              border: "1px solid #00ff8815",
              borderRadius: 6,
              zIndex: 500,
            }}
          >
            {Object.entries(CATEGORY_META).map(([key, value]) => (
              <div
                key={key}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 9,
                  color: "#c0e8d0",
                  marginBottom: 4,
                }}
              >
                <div
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    background: `${value.color}30`,
                    border: `1.5px solid ${value.color}`,
                  }}
                />
                {value.icon} {value.label}
              </div>
            ))}
          </div>
        </div>

        {selectedStory && <StoryPanel story={selectedStory} onClose={() => setSelectedId(null)} />}
      </div>
    </div>
  );
}
