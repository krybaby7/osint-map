import { CATEGORY_META } from "../lib/categoryMeta";

export default function FeedList({ stories, selectedId, onSelect, selectedDay }) {
    const filtered = stories.filter(s => !selectedDay || s.event_date === selectedDay);

    if (filtered.length === 0) {
        return <div style={{ padding: 20, fontSize: 11, color: "#00ff8840" }}>No events found for this selection.</div>;
    }

    return (
        <div style={{ flex: 1, overflowY: "auto", padding: "0 12px 12px" }}>
            {filtered.map(story => {
                const cat = CATEGORY_META[story.category] || CATEGORY_META.informational_narrative;
                const isSelected = story.cluster_id === selectedId;
                return (
                    <div key={story.cluster_id} onClick={() => onSelect(story.cluster_id)} style={{
                        padding: "10px 12px",
                        border: `1px solid ${isSelected ? cat.color + "50" : "#00ff8812"}`,
                        borderRadius: 5,
                        marginBottom: 6,
                        cursor: "pointer",
                        background: isSelected ? cat.color + "08" : "transparent",
                        transition: "all 0.2s",
                        borderLeft: `3px solid ${cat.color}`,
                    }}>
                        <div style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 4 }}>
                            <span style={{
                                fontSize: 8, padding: "1px 5px", borderRadius: 2,
                                background: cat.color + "20", color: cat.color, fontWeight: 700,
                            }}>{cat.icon} {cat.label}</span>
                            <span style={{ fontSize: 8, color: "#00ff8840" }}>{story.event_count} articles</span>
                        </div>
                        <div style={{ fontSize: 11, color: "#e0ffe8", lineHeight: 1.4, fontWeight: 500 }}>
                            {story.title}
                        </div>
                        <div style={{ fontSize: 9, color: "#00ff8840", marginTop: 4 }}>
                            ðŸ“ {story.region.replace('_', ' ').toUpperCase()} Â· {story.event_date}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

