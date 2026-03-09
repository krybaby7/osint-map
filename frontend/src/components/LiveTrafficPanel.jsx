const LAYER_META = {
  flights: {
    label: "Live Flights",
    detail: "OpenSky snapshots",
    color: "#fbbf24",
  },
  vessels: {
    label: "Naval / Maritime",
    detail: "AIS stream",
    color: "#3b82f6",
  },
};

function formatUpdatedAt(timestamp) {
  if (!timestamp) return "Waiting for first snapshot";
  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) return "Waiting for first snapshot";
  return `Updated ${parsed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;
}

function summarizeProvider(key, provider) {
  if (!provider) return "Provider status unavailable";
  if (!provider.configured) return provider.error || "Provider not configured";
  if (key === "vessels") {
    if (provider.error) return provider.error;
    return provider.connected ? "Stream connected" : "Stream connecting";
  }
  if (provider.error) return provider.error;
  return provider.cached ? "Serving cached snapshot" : "Provider online";
}

export default function LiveTrafficPanel({
  layers,
  onToggleLayer,
  flightsCount,
  vesselsCount,
  status,
  lastUpdated,
  isLoading,
  error,
}) {
  const counts = {
    flights: flightsCount,
    vessels: vesselsCount,
  };

  return (
    <div style={{
      position: "absolute",
      top: 16,
      right: 16,
      width: 250,
      padding: "12px 12px 10px",
      background: "#060d08dd",
      border: "1px solid #00ff8818",
      borderRadius: 8,
      zIndex: 500,
      backdropFilter: "blur(10px)",
      boxShadow: "0 8px 24px rgba(0, 0, 0, 0.28)",
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
        <div style={{ fontSize: 9, letterSpacing: 2, color: "#00ff8860", fontWeight: 700 }}>
          LIVE TRAFFIC
        </div>
        <div style={{
          fontSize: 8,
          color: isLoading ? "#fbbf24" : "#00ff8848",
          letterSpacing: 1,
          textTransform: "uppercase",
        }}>
          {isLoading ? "Refreshing" : "Synced"}
        </div>
      </div>

      <div style={{ fontSize: 9, color: "#c0e8d0", marginBottom: 10 }}>
        {formatUpdatedAt(lastUpdated)}
      </div>

      {Object.entries(LAYER_META).map(([key, meta]) => {
        const active = layers[key];
        const provider = key === "flights" ? status?.flights : status?.vessels;

        return (
          <div key={key} style={{ marginBottom: 8 }}>
            <button
              onClick={() => onToggleLayer(key)}
              style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                padding: "8px 10px",
                borderRadius: 6,
                cursor: "pointer",
                background: active ? `${meta.color}14` : "transparent",
                border: `1px solid ${active ? `${meta.color}55` : "#00ff8818"}`,
                color: active ? "#e0ffe8" : "#88b89a",
                textAlign: "left",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{
                  width: 10,
                  height: 10,
                  borderRadius: "50%",
                  background: meta.color,
                  boxShadow: `0 0 10px ${meta.color}55`,
                  opacity: active ? 1 : 0.45,
                }} />
                <div>
                  <div style={{ fontSize: 10, fontWeight: 700 }}>{meta.label}</div>
                  <div style={{ fontSize: 8, color: active ? "#9fd4b2" : "#6f9379" }}>{meta.detail}</div>
                </div>
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, color: meta.color }}>{counts[key]}</div>
            </button>
            <div style={{ fontSize: 8, color: "#7fa18a", marginTop: 4, lineHeight: 1.35 }}>
              {summarizeProvider(key, provider)}
            </div>
          </div>
        );
      })}

      {error && (
        <div style={{
          marginTop: 8,
          padding: "7px 8px",
          borderRadius: 6,
          border: "1px solid #f9731640",
          background: "#f9731612",
          color: "#f7b37c",
          fontSize: 8,
          lineHeight: 1.4,
        }}>
          {error}
        </div>
      )}
    </div>
  );
}
