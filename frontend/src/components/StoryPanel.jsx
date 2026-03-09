import { CATEGORY_META } from "../lib/categoryMeta";

const OWNERSHIP_COLORS = {
    independent: { bg: "#16a34a", label: "Independent" },
    western_corporate: { bg: "#3b82f6", label: "Western Corporate" },
    western_public: { bg: "#60a5fa", label: "Western Public" },
    western_independent: { bg: "#93c5fd", label: "Western Independent" },
    israeli_aligned: { bg: "#818cf8", label: "Israeli-Aligned" },
    iranian_state: { bg: "#22c55e", label: "Iranian State" },
    iranian_aligned: { bg: "#4ade80", label: "Iran-Aligned" },
    qatari_state: { bg: "#f97316", label: "Qatari State" },
    saudi_aligned: { bg: "#eab308", label: "Saudi-Aligned" },
    russian_state: { bg: "#ef4444", label: "Russian State" },
    chinese_state: { bg: "#dc2626", label: "Chinese State" },
    turkish_state: { bg: "#f59e0b", label: "Turkish State" },
};

const CONFIDENCE_META = {
    HIGH: { color: "#22c55e", label: "âœ“ HIGH CONFIDENCE" },
    MEDIUM: { color: "#eab308", label: "â—Ž MEDIUM CONFIDENCE" },
    LOW: { color: "#f97316", label: "âš  LOW CONFIDENCE" },
    DEVELOPING: { color: "#ef4444", label: "â—Ž DEVELOPING" },
};

function SourceCard({ source }) {
    const own = OWNERSHIP_COLORS[source.ownership_type] || { bg: "#666", label: "Unknown" };

    return (
        <div style={{
            padding: "12px 14px",
            background: "#0a120c",
            border: "1px solid #1a2f1e",
            borderRadius: 6,
            marginBottom: 8,
            borderLeft: `3px solid ${own.bg}`,
        }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                <div>
                    <span style={{ fontSize: 13, fontWeight: 700, color: "#e0ffe8" }}>{source.outlet_name}</span>
                    <span style={{
                        marginLeft: 8, fontSize: 9, padding: "2px 6px", borderRadius: 3,
                        background: own.bg + "20", color: own.bg, fontWeight: 700, letterSpacing: 0.5,
                    }}>{own.label}</span>
                </div>
                <a href={source.article_url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 9, color: "#06b6d4", textDecoration: "none" }}>
                    Read â†’
                </a>
            </div>

            <div style={{ fontSize: 11, color: "#94a3b8", marginBottom: 6, lineHeight: 1.2 }}>
                {source.article_title}
            </div>

            <div style={{ fontSize: 10, color: "#c0e8d0", lineHeight: 1.5, marginBottom: 8 }}>
                <span style={{ color: "#00ff8860", fontWeight: 700 }}>Their angle:</span> {source.tone_summary}
            </div>

            <div style={{ fontSize: 9, color: "#00ff8840", lineHeight: 1.4 }}>
                <span style={{ fontWeight: 700 }}>Who owns them:</span> {source.owner_description}
            </div>
        </div>
    );
}

export default function StoryPanel({ story, onClose }) {
    if (!story) return null;

    const cat = CATEGORY_META[story.category] || CATEGORY_META.informational_narrative;
    const conf = CONFIDENCE_META[story.confidence] || CONFIDENCE_META.DEVELOPING;

    const sources = story.source_articles || [];

    return (
        <div style={{
            width: 440, height: "100%", background: "#060d08ee",
            borderLeft: "1px solid #00ff8815",
            display: "flex", flexDirection: "column",
            backdropFilter: "blur(12px)",
            overflow: "hidden", zIndex: 100
        }}>
            {/* Header */}
            <div style={{ padding: "14px 16px", borderBottom: "1px solid #00ff8815" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <span style={{
                        fontSize: 9, padding: "3px 8px", borderRadius: 3,
                        background: cat.color + "20", color: cat.color, fontWeight: 700, letterSpacing: 1,
                    }}>{cat.icon} {cat.label.toUpperCase()}</span>
                    <button onClick={onClose} style={{
                        background: "none", border: "1px solid #00ff8820", color: "#00ff8860",
                        padding: "2px 8px", borderRadius: 3, cursor: "pointer", fontSize: 11, fontFamily: "monospace"
                    }}>âœ•</button>
                </div>
                <div style={{ fontSize: 18, color: "#e0ffe8", fontWeight: "bold", marginBottom: 6 }}>{story.title}</div>
                <div style={{ fontSize: 8, color: conf.color, letterSpacing: 1, marginBottom: 6 }}>{conf.label}</div>
                <div style={{ fontSize: 10, color: "#00ff8860", marginBottom: 2 }}>
                    ðŸ“ {story.region.replace('_', ' ').toUpperCase()} Â· {story.event_date} Â· {story.event_count} articles covering this
                </div>
            </div>

            {/* Scrollable content */}
            <div style={{ flex: 1, overflowY: "auto", padding: "14px 16px" }}>
                {/* Child-friendly summary */}
                <div style={{
                    fontSize: 13, color: "#e0ffe8", lineHeight: 1.7,
                    padding: "12px 14px", background: "#0a1f0f",
                    borderRadius: 6, border: "1px solid #00ff8815",
                    marginBottom: 16,
                }}>
                    <b>Analysis Details:</b><br />
                    {story.summary}<br /><br />
                    <b>Why it matters:</b><br />
                    {story.why_it_matters}
                </div>

                {/* Social Pulse */}
                {story.social_pulse && (
                    <div style={{
                        padding: "10px 12px", background: "#8b5cf610",
                        border: "1px solid #8b5cf625", borderRadius: 6, marginBottom: 16,
                    }}>
                        <div style={{ fontSize: 9, color: "#8b5cf6", letterSpacing: 1, marginBottom: 4, fontWeight: 700 }}>
                            ðŸ’¬ WHAT X/TWITTER IS SAYING
                        </div>
                        <div style={{ fontSize: 11, color: "#d0ffe0", lineHeight: 1.5 }}>{story.social_pulse}</div>
                    </div>
                )}

                {/* Sources Map */}
                <div style={{ marginBottom: 12 }}>
                    <div style={{
                        fontSize: 10, letterSpacing: 2, color: "#00ff8860",
                        marginBottom: 10, fontWeight: 700,
                        paddingBottom: 6, borderBottom: "1px solid #00ff8815",
                    }}>
                        ðŸ“° THE SAME STORY, TOLD BY DIFFERENT OWNERS
                    </div>

                    <div style={{ fontSize: 10, color: "#94a3b8", marginBottom: 12, lineHeight: 1.5 }}>
                        Below are news outlets covering this event. Each one is colored by <b style={{ color: "#e0ffe8" }}>who owns or funds them</b>.
                        Notice how the same facts get different framing depending on the owner's interests.
                    </div>

                    {sources.map(src => (
                        <SourceCard key={src.id} source={src} />
                    ))}
                    {sources.length === 0 && <div style={{ fontSize: 11, color: "#00ff8840" }}>No source articles saved for this event.</div>}
                </div>

                {/* Ownership Legend */}
                {sources.length > 0 && (
                    <div style={{
                        padding: "10px 12px", background: "#0a120c",
                        border: "1px solid #1a2f1e", borderRadius: 6,
                    }}>
                        <div style={{ fontSize: 9, letterSpacing: 1, color: "#00ff8860", marginBottom: 8, fontWeight: 700 }}>
                            ðŸ”‘ OWNERSHIP KEY IN THIS STORY
                        </div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                            {Object.entries(OWNERSHIP_COLORS).filter(([k]) =>
                                sources.some(s => s.ownership_type === k)
                            ).map(([key, val]) => (
                                <span key={key} style={{
                                    fontSize: 8, padding: "2px 6px", borderRadius: 3,
                                    background: val.bg + "20", color: val.bg, fontWeight: 700,
                                }}>{val.label}</span>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

