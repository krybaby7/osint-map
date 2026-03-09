import { useCallback, useEffect } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { CATEGORY_META } from "../lib/categoryMeta";

const FLIGHT_COLORS = {
  tanker: "#3b82f6",
  awacs: "#8b5cf6",
  cargo: "#22c55e",
  isr: "#f97316",
  support: "#06b6d4",
  aircraft: "#fbbf24",
};

const VESSEL_COLORS = {
  naval: "#3b82f6",
  tanker: "#06b6d4",
  cargo: "#22c55e",
  passenger: "#f97316",
  service: "#8b5cf6",
  maritime: "#94a3b8",
};

function createPulseIcon(categoryInfo, isSelected) {
  const color = categoryInfo.color;
  const html = `
    <div class="pulse-marker ${isSelected ? "selected" : ""}">
      <div class="pulse-marker-ring" style="width: 40px; height: 40px; border-color: ${color};"></div>
      <div class="pulse-marker-core" style="width: 16px; height: 16px; background: ${color}40; border-color: ${color}; display: flex; align-items: center; justify-content: center;">
        <div style="width: 6px; height: 6px; border-radius: 50%; background: ${color};"></div>
      </div>
    </div>
  `;
  return L.divIcon({
    html,
    className: "",
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });
}

function createTrafficIcon(kind, color, heading = 0, stale = false) {
  const html = `
    <div class="traffic-marker-shell ${stale ? "stale" : ""}" style="--traffic-color:${color}; --traffic-heading:${heading}deg;">
      <div class="${kind === "flight" ? "traffic-flight-glyph" : "traffic-vessel-glyph"}"></div>
    </div>
  `;
  return L.divIcon({
    html,
    className: "",
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -10],
  });
}

function MapController({ selectedStory }) {
  const map = useMap();

  useEffect(() => {
    if (!selectedStory || selectedStory.lat == null || selectedStory.lng == null) {
      return;
    }
    map.flyTo([Number(selectedStory.lat), Number(selectedStory.lng)], 5, { duration: 1.5 });
  }, [selectedStory, map]);

  return null;
}

function MapBoundsReporter({ onBoundsChange }) {
  const map = useMap();
  const emitBounds = useCallback(() => {
    if (!onBoundsChange) return;
    const bounds = map.getBounds();
    onBoundsChange({
      south: Number(bounds.getSouth().toFixed(4)),
      west: Number(bounds.getWest().toFixed(4)),
      north: Number(bounds.getNorth().toFixed(4)),
      east: Number(bounds.getEast().toFixed(4)),
    });
  }, [map, onBoundsChange]);

  useEffect(() => {
    emitBounds();
  }, [emitBounds]);

  useMapEvents({
    moveend: emitBounds,
    zoomend: emitBounds,
  });

  return null;
}

function formatAge(seconds) {
  if (seconds == null) return "Fresh";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  return `${minutes}m ago`;
}

function formatTimestamp(timestamp) {
  if (!timestamp) return "Unknown";
  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) return "Unknown";
  return parsed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export default function MapView({
  stories,
  selectedId,
  onSelect,
  selectedDay,
  flights,
  vessels,
  trafficLayers,
  onBoundsChange,
}) {
  const filteredStories = stories.filter((story) => !selectedDay || story.event_date === selectedDay);
  const selectedStory = stories.find((story) => story.cluster_id === selectedId);

  return (
    <div style={{ height: "100%", width: "100%" }}>
      <MapContainer
        center={[32.0, 45.0]}
        zoom={4}
        style={{ height: "100%", width: "100%", background: "#060d08" }}
        zoomControl={false}
      >
        <MapController selectedStory={selectedStory} />
        <MapBoundsReporter onBoundsChange={onBoundsChange} />

        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
        />

        {filteredStories.map((story) => {
          const lat = Number(story.lat);
          const lng = Number(story.lng);
          if (Number.isNaN(lat) || Number.isNaN(lng) || (lat === 0 && lng === 0)) {
            return null;
          }

          const category = CATEGORY_META[story.category] || CATEGORY_META.informational_narrative;
          const isSelected = story.cluster_id === selectedId;
          const icon = createPulseIcon(category, isSelected);

          return (
            <Marker
              key={story.cluster_id}
              position={[lat, lng]}
              icon={icon}
              eventHandlers={{
                click: () => onSelect(story.cluster_id),
              }}
            />
          );
        })}

        {trafficLayers.flights && flights.map((flight) => {
          const color = FLIGHT_COLORS[flight.classification] || FLIGHT_COLORS.aircraft;
          const icon = createTrafficIcon(
            "flight",
            color,
            flight.heading || 0,
            (flight.last_contact_age_seconds || 0) > 180,
          );

          return (
            <Marker
              key={`flight-${flight.id}`}
              position={[flight.lat, flight.lng]}
              icon={icon}
            >
              <Popup>
                <div style={{ minWidth: 210, color: "#d9fbe3" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <strong style={{ color }}>{flight.label}</strong>
                    <span style={{
                      fontSize: 11,
                      padding: "2px 6px",
                      borderRadius: 999,
                      background: `${color}22`,
                      color,
                    }}>
                      {flight.classification_label}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, lineHeight: 1.45 }}>
                    <div>Country: {flight.origin_country || "Unknown"}</div>
                    <div>Altitude: {flight.altitude_ft ? `${flight.altitude_ft.toLocaleString()} ft` : "Unknown"}</div>
                    <div>Speed: {flight.speed_knots ? `${flight.speed_knots} kts` : "Unknown"}</div>
                    <div>Track: {flight.heading != null ? `${flight.heading} deg` : "Unknown"}</div>
                    <div>Class: {flight.category_label || "Unknown"}</div>
                    <div>Seen: {formatAge(flight.last_contact_age_seconds)}</div>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {trafficLayers.vessels && vessels.map((vessel) => {
          const color = VESSEL_COLORS[vessel.classification] || VESSEL_COLORS.maritime;
          const icon = createTrafficIcon("vessel", color, vessel.heading || 0, false);

          return (
            <Marker
              key={`vessel-${vessel.id}`}
              position={[vessel.lat, vessel.lng]}
              icon={icon}
            >
              <Popup>
                <div style={{ minWidth: 220, color: "#d9fbe3" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <strong style={{ color }}>{vessel.name || vessel.mmsi}</strong>
                    <span style={{
                      fontSize: 11,
                      padding: "2px 6px",
                      borderRadius: 999,
                      background: `${color}22`,
                      color,
                    }}>
                      {vessel.classification_label}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, lineHeight: 1.45 }}>
                    <div>MMSI: {vessel.mmsi}</div>
                    <div>Type: {vessel.ship_type_label || "Unknown"}</div>
                    <div>Speed: {vessel.speed_knots ? `${vessel.speed_knots} kts` : "Unknown"}</div>
                    <div>Heading: {vessel.heading != null ? `${vessel.heading} deg` : "Unknown"}</div>
                    <div>Destination: {vessel.destination || "Not reported"}</div>
                    <div>Seen: {formatTimestamp(vessel.last_seen)}</div>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
