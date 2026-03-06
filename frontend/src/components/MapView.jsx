import { useEffect, useState } from "react"
import { MapContainer, TileLayer, Marker, useMap } from "react-leaflet"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import { CATEGORY_META } from "../App"

function createPulseIcon(categoryInfo, isSelected) {
    const color = categoryInfo.color;
    const html = `
    <div class="pulse-marker ${isSelected ? 'selected' : ''}">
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
        iconAnchor: [20, 20]
    });
}

// Center view logic
const MapController = ({ selectedStory }) => {
    const map = useMap();
    useEffect(() => {
        if (selectedStory && selectedStory.lat && selectedStory.lng) {
            map.flyTo([selectedStory.lat, selectedStory.lng], 5, { duration: 1.5 });
        }
    }, [selectedStory, map]);
    return null;
};

export default function MapView({ stories, selectedId, onSelect, selectedDay }) {
    const filtered = stories.filter(s => !selectedDay || s.event_date === selectedDay);
    const selectedStory = stories.find(s => s.cluster_id === selectedId);

    return (
        <div style={{ height: "100%", width: "100%" }}>
            <MapContainer
                center={[32.0, 45.0]}
                zoom={4}
                style={{ height: "100%", width: "100%", background: "#060d08" }}
                zoomControl={false}
            >
                <MapController selectedStory={selectedStory} />
                {/* Dark theme tiles - CartoDB Dark Matter */}
                <TileLayer
                    url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
                />

                {filtered.map(story => {
                    // GDELT might return 0,0 sometimes which is gulf of guinea, filter out.
                    if (!story.lat && !story.lng || (story.lat === 0 && story.lng === 0)) return null;

                    const cat = CATEGORY_META[story.category] || CATEGORY_META.informational_narrative;
                    const isSelected = story.cluster_id === selectedId;
                    const icon = createPulseIcon(cat, isSelected);

                    return (
                        <Marker
                            key={story.cluster_id}
                            position={[story.lat, story.lng]}
                            icon={icon}
                            eventHandlers={{
                                click: () => onSelect(story.cluster_id)
                            }}
                        >
                        </Marker>
                    )
                })}
            </MapContainer>
        </div>
    )
}
