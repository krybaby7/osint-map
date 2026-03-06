import { useState, useEffect, useRef } from "react";

// ── Mock data representing what your pipeline would produce ──
const STORIES = [
  {
    id: 1,
    title: "US launches airstrikes on Iranian military targets",
    summary: "The United States military struck several Iranian military bases early Wednesday morning. The attacks targeted missile storage sites and radar stations. Iran's government called this an act of war, while the US said it was responding to threats against American troops in the region. This is the biggest direct military action between the US and Iran in decades.",
    lat: 32.43, lng: 53.69,
    region: "Iran",
    category: "military_security",
    confidence: "CONFIRMED",
    event_count: 87,
    social_pulse: "Trending #1 worldwide. OSINT accounts posting satellite imagery of damage. Iranian state TV showing anti-aircraft fire footage. Debate over whether this escalates further.",
    date: "2026-03-05",
    sources: [
      { outlet: "Reuters", title: "US strikes Iranian military sites in major escalation", url: "#", ownership: "independent", ownership_detail: "Thomson Reuters Corp — publicly traded, London-based", tone: "Factual reporting focusing on military details and immediate consequences", sentiment: 0 },
      { outlet: "CNN", title: "Breaking: US launches major military operation against Iran", url: "#", ownership: "western_corporate", ownership_detail: "Warner Bros. Discovery — US media conglomerate", tone: "Emphasizes US military capability and frames strikes as defensive response", sentiment: -0.5 },
      { outlet: "Press TV", title: "Zionist-American aggression targets Iranian sovereign territory", url: "#", ownership: "iranian_state", ownership_detail: "Islamic Republic of Iran Broadcasting (IRIB) — directly controlled by Supreme Leader's office", tone: "Frames attack as unprovoked aggression, emphasizes civilian areas nearby", sentiment: -2.0 },
      { outlet: "Al Jazeera", title: "US attacks Iran: What we know so far", url: "#", ownership: "qatari_state", ownership_detail: "Al Jazeera Media Network — funded by Qatar government", tone: "Balanced but highlights regional destabilization concerns and civilian impact", sentiment: -0.8 },
      { outlet: "Fox News", title: "US delivers powerful message to Iranian regime", url: "#", ownership: "western_corporate", ownership_detail: "Fox Corporation — Murdoch family controlled", tone: "Strongly supportive of strikes, frames as overdue action against aggression", sentiment: 1.5 },
      { outlet: "CGTN", title: "US military strikes in Middle East raise global tensions", url: "#", ownership: "chinese_state", ownership_detail: "China Global Television Network — Chinese Communist Party via CMG", tone: "Criticizes US unilateralism, calls for UN involvement and dialogue", sentiment: -1.0 },
    ]
  },
  {
    id: 2,
    title: "Iran threatens to close Strait of Hormuz",
    summary: "Iran's military leaders said they could close the Strait of Hormuz — a narrow water passage where 20% of the world's oil passes through every day. If they do this, oil prices would skyrocket and many countries would face energy shortages. This threat is Iran's way of showing it can hurt the global economy if attacked.",
    lat: 26.57, lng: 56.25,
    region: "Strait of Hormuz",
    category: "economic_financial",
    confidence: "DEVELOPING",
    event_count: 34,
    social_pulse: "Oil traders panicking on Twitter. #HormuzCrisis trending. Shipping industry accounts reporting vessels rerouting.",
    date: "2026-03-05",
    sources: [
      { outlet: "Bloomberg", title: "Oil surges past $120 on Hormuz closure threat", url: "#", ownership: "independent", ownership_detail: "Bloomberg LP — owned by Michael Bloomberg", tone: "Focuses on market impact and shipping data", sentiment: 0 },
      { outlet: "Fars News", title: "Iran demonstrates strategic control over vital waterway", url: "#", ownership: "iranian_state", ownership_detail: "Linked to IRGC — Iran's Revolutionary Guard Corps", tone: "Presents closure capability as deterrent strength", sentiment: 1.5 },
      { outlet: "BBC", title: "Strait of Hormuz: Why Iran's threat matters for everyone", url: "#", ownership: "western_public", ownership_detail: "BBC — UK public broadcaster, funded by license fee, editorially independent", tone: "Explainer format, contextualizes historical threats vs actual closures", sentiment: -0.2 },
    ]
  },
  {
    id: 3,
    title: "Emergency UN Security Council meeting called",
    summary: "The United Nations called an emergency meeting of the Security Council — the 15-country group that decides on matters of war and peace. Russia and China are expected to condemn the US strikes, while the US, UK, and France will likely defend them. This meeting matters because it shows how the world's most powerful countries are taking sides.",
    lat: 40.75, lng: -73.97,
    region: "United Nations, New York",
    category: "diplomatic_political",
    confidence: "CONFIRMED",
    event_count: 45,
    social_pulse: "Diplomats live-tweeting from UN headquarters. #UNSC trending. Debate over whether veto will be used.",
    date: "2026-03-05",
    sources: [
      { outlet: "AP News", title: "UN Security Council convenes emergency session on Iran crisis", url: "#", ownership: "independent", ownership_detail: "The Associated Press — non-profit news cooperative", tone: "Straight reporting on procedural details and country positions", sentiment: 0 },
      { outlet: "RT", title: "Russia demands immediate ceasefire and condemns American imperialism at UN", url: "#", ownership: "russian_state", ownership_detail: "RT (Russia Today) — funded by Russian government via ANO TV-Novosti", tone: "Amplifies Russian diplomatic position, frames US as aggressor", sentiment: -1.5 },
      { outlet: "Times of Israel", title: "Israel backs US at UN, warns Iran nuclear program justified strikes", url: "#", ownership: "western_aligned", ownership_detail: "Times of Israel — independent Israeli outlet, private ownership", tone: "Strong pro-Israel framing, connects strikes to nuclear threat", sentiment: 1.0 },
    ]
  },
  {
    id: 4,
    title: "Civilians flee border areas in western Iran",
    summary: "Thousands of families are leaving cities in western Iran near the Iraqi border, afraid of more airstrikes. Hospitals in the area report being overwhelmed. The Iranian Red Crescent is setting up emergency shelters. Children and elderly people are most at risk because roads are jammed and fuel is running low.",
    lat: 34.08, lng: 49.69,
    region: "Western Iran",
    category: "societal_humanitarian",
    confidence: "CONFIRMED",
    event_count: 23,
    social_pulse: "Viral videos of traffic jams fleeing cities. Iranian citizens posting pleas for help. International aid organizations mobilizing.",
    date: "2026-03-05",
    sources: [
      { outlet: "IRNA", title: "Citizens advised to remain calm as civil defense measures activate", url: "#", ownership: "iranian_state", ownership_detail: "Islamic Republic News Agency — official Iranian state news agency", tone: "Downplays panic, emphasizes government preparedness", sentiment: 0.5 },
      { outlet: "The Guardian", title: "Iranian civilians bear brunt of US strikes as thousands flee", url: "#", ownership: "western_independent", ownership_detail: "Scott Trust Limited — independent UK trust, no owner profits", tone: "Focuses on human cost, interviews with displaced families", sentiment: -1.5 },
      { outlet: "Al Arabiya", title: "Mass displacement in Iran's western provinces", url: "#", ownership: "saudi_aligned", ownership_detail: "Al Arabiya — owned by Saudi-controlled MBC Group", tone: "Reports facts but subtly notes Iran's military buildup caused the situation", sentiment: -0.3 },
    ]
  },
  {
    id: 5,
    title: "Israel raises military alert level to highest setting",
    summary: "Israel's military put all its forces on the highest alert level, meaning every soldier is ready for action. They moved Iron Dome missile defense batteries to the north near Lebanon and south near Gaza. Israel is worried that Iran's allies — Hezbollah in Lebanon and Hamas in Gaza — might attack Israel in revenge for the US strikes on Iran.",
    lat: 32.09, lng: 34.78,
    region: "Israel",
    category: "military_security",
    confidence: "CONFIRMED",
    event_count: 56,
    social_pulse: "Israeli OSINT accounts sharing troop movement images. Hezbollah channels unusually quiet. Lebanese border residents reporting unusual activity.",
    date: "2026-03-04",
    sources: [
      { outlet: "Haaretz", title: "IDF activates full alert as Iran vows retaliation through proxies", url: "#", ownership: "western_aligned", ownership_detail: "Haaretz Group — Israeli, partly owned by Schocken family", tone: "Critical of government preparation, questions diplomatic failures", sentiment: -0.5 },
      { outlet: "Jerusalem Post", title: "Israel ready for any scenario as IDF deploys across all fronts", url: "#", ownership: "western_aligned", ownership_detail: "Jerusalem Post Group — owned by Eli Azur", tone: "Confident in military readiness, supportive of defense posture", sentiment: 1.0 },
      { outlet: "Al Mayadeen", title: "Resistance axis prepares response to Zionist aggression", url: "#", ownership: "iranian_aligned", ownership_detail: "Al Mayadeen — Lebanese outlet, close ties to Hezbollah and Iran", tone: "Frames as resistance narrative, implies retaliation is coming", sentiment: -2.0 },
    ]
  },
  {
    id: 6,
    title: "Oil prices spike to $125 per barrel",
    summary: "The price of oil jumped to $125 per barrel — the highest in years. This happened because traders are afraid the fighting could disrupt oil shipments through the Persian Gulf. When oil gets expensive, everything else gets more expensive too — gas, food, shipping. Countries in Europe and Asia that depend on Middle Eastern oil are especially worried.",
    lat: 25.12, lng: 51.32,
    region: "Persian Gulf",
    category: "economic_financial",
    confidence: "CONFIRMED",
    event_count: 29,
    social_pulse: "Finance Twitter in meltdown. #OilCrisis trending. Gas station price gouging reports emerging in multiple countries.",
    date: "2026-03-05",
    sources: [
      { outlet: "Financial Times", title: "Brent crude spikes above $125 as Middle East conflict escalates", url: "#", ownership: "independent", ownership_detail: "Nikkei Inc. — Japanese media conglomerate", tone: "Data-driven analysis of market reaction and supply chain implications", sentiment: 0 },
      { outlet: "TASS", title: "Russian energy exports benefit as Middle East chaos disrupts competitors", url: "#", ownership: "russian_state", ownership_detail: "TASS — Russian state news agency", tone: "Notes opportunity for Russian oil sales, subtly positive about market disruption", sentiment: 0.8 },
    ]
  }
];

const CATEGORY_META = {
  military_security:      { color: "#ff3366", icon: "⚔", label: "Military & Security" },
  diplomatic_political:   { color: "#3b82f6", icon: "🤝", label: "Diplomacy & Politics" },
  economic_financial:     { color: "#22c55e", icon: "💰", label: "Economy & Trade" },
  societal_humanitarian:  { color: "#f97316", icon: "🏥", label: "People & Humanitarian" },
  informational_narrative:{ color: "#8b5cf6", icon: "📡", label: "News & Narrative" },
};

const OWNERSHIP_COLORS = {
  independent:       { bg: "#16a34a", label: "Independent" },
  western_corporate:  { bg: "#3b82f6", label: "Western Corporate" },
  western_public:     { bg: "#60a5fa", label: "Western Public" },
  western_independent:{ bg: "#93c5fd", label: "Western Independent" },
  western_aligned:    { bg: "#818cf8", label: "Western-Aligned" },
  iranian_state:      { bg: "#22c55e", label: "Iranian State" },
  iranian_aligned:    { bg: "#4ade80", label: "Iran-Aligned" },
  qatari_state:       { bg: "#f97316", label: "Qatari State" },
  saudi_aligned:      { bg: "#eab308", label: "Saudi-Aligned" },
  russian_state:      { bg: "#ef4444", label: "Russian State" },
  chinese_state:      { bg: "#dc2626", label: "Chinese State" },
};

const CONFIDENCE_META = {
  CONFIRMED:  { color: "#22c55e", label: "✓ Confirmed by multiple sources" },
  DEVELOPING: { color: "#eab308", label: "◎ Story still developing" },
  DISPUTED:   { color: "#f97316", label: "⚠ Sources disagree on details" },
  UNVERIFIED: { color: "#ef4444", label: "✗ Not yet verified" },
};

// ── Simple Map Component (SVG-based for prototype) ──
function MapView({ stories, selectedId, onSelect, selectedDay }) {
  const filtered = stories.filter(s => !selectedDay || s.date === selectedDay);
  
  // Simple mercator projection for the region
  const project = (lat, lng) => {
    const x = ((lng + 80) / 160) * 900 + 50;
    const y = ((50 - lat) / 60) * 500 + 20;
    return [Math.max(30, Math.min(970, x)), Math.max(20, Math.min(520, y))];
  };

  return (
    <svg viewBox="0 0 1000 550" style={{ width: "100%", height: "100%", background: "#0a0f0d" }}>
      {/* Grid lines */}
      {[...Array(20)].map((_, i) => (
        <line key={`h${i}`} x1={0} y1={i*28+10} x2={1000} y2={i*28+10} stroke="#0f1f14" strokeWidth={0.5} />
      ))}
      {[...Array(25)].map((_, i) => (
        <line key={`v${i}`} x1={i*42+10} y1={0} x2={i*42+10} y2={550} stroke="#0f1f14" strokeWidth={0.5} />
      ))}
      
      {/* Region labels */}
      {[
        ["IRAN", 32, 53], ["ISRAEL", 31, 35], ["IRAQ", 33, 44], 
        ["SYRIA", 35, 38], ["SAUDI ARABIA", 24, 45], ["TURKEY", 39, 35],
        ["EGYPT", 27, 30], ["YEMEN", 15, 48], ["UNITED STATES", 39, -98],
      ].map(([name, lat, lng]) => {
        const [x, y] = project(lat, lng);
        return <text key={name} x={x} y={y} fill="#0f2f18" fontSize={10} fontFamily="monospace" textAnchor="middle" fontWeight="bold">{name}</text>;
      })}

      {/* Story hotspots */}
      {filtered.map(story => {
        const [x, y] = project(story.lat, story.lng);
        const cat = CATEGORY_META[story.category] || CATEGORY_META.informational_narrative;
        const isSelected = story.id === selectedId;
        const radius = Math.min(24, 8 + story.event_count / 8);
        
        return (
          <g key={story.id} onClick={() => onSelect(story.id)} style={{ cursor: "pointer" }}>
            {/* Pulse ring */}
            <circle cx={x} cy={y} r={radius + 8} fill="none" stroke={cat.color} strokeWidth={1} opacity={0.3}>
              <animate attributeName="r" from={radius + 4} to={radius + 16} dur="2s" repeatCount="indefinite" />
              <animate attributeName="opacity" from={0.4} to={0} dur="2s" repeatCount="indefinite" />
            </circle>
            {/* Main dot */}
            <circle cx={x} cy={y} r={radius} fill={cat.color + "30"} stroke={cat.color} strokeWidth={isSelected ? 3 : 1.5} />
            {/* Center */}
            <circle cx={x} cy={y} r={3} fill={cat.color} />
            {/* Label */}
            <text x={x} y={y - radius - 6} fill="#c0e8d0" fontSize={9} fontFamily="monospace" textAnchor="middle" fontWeight={isSelected ? "bold" : "normal"}>
              {story.region}
            </text>
            {/* Article count */}
            <text x={x} y={y + 4} fill="white" fontSize={8} fontFamily="monospace" textAnchor="middle" fontWeight="bold">
              {story.event_count}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ── Source Card (the key component - shows ownership) ──
function SourceCard({ source }) {
  const own = OWNERSHIP_COLORS[source.ownership] || { bg: "#666", label: "Unknown" };
  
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
          <span style={{ fontSize: 13, fontWeight: 700, color: "#e0ffe8" }}>{source.outlet}</span>
          <span style={{
            marginLeft: 8, fontSize: 9, padding: "2px 6px", borderRadius: 3,
            background: own.bg + "20", color: own.bg, fontWeight: 700, letterSpacing: 0.5,
          }}>{own.label}</span>
        </div>
        <a href={source.url} target="_blank" rel="noopener" style={{ fontSize: 9, color: "#06b6d4", textDecoration: "none" }}>
          Read →
        </a>
      </div>
      
      <div style={{ fontSize: 11, color: "#94a3b8", marginBottom: 6, lineHeight: 1.2 }}>
        {source.title}
      </div>
      
      <div style={{ fontSize: 10, color: "#c0e8d0", lineHeight: 1.5, marginBottom: 8 }}>
        <span style={{ color: "#00ff8860", fontWeight: 700 }}>Their angle:</span> {source.tone}
      </div>
      
      <div style={{ fontSize: 9, color: "#00ff8840", lineHeight: 1.4 }}>
        <span style={{ fontWeight: 700 }}>Who owns them:</span> {source.ownership_detail}
      </div>
    </div>
  );
}

// ── Story Detail Panel ──
function StoryPanel({ story, onClose }) {
  if (!story) return null;
  
  const cat = CATEGORY_META[story.category] || CATEGORY_META.informational_narrative;
  const conf = CONFIDENCE_META[story.confidence] || CONFIDENCE_META.DEVELOPING;
  
  // Group sources by ownership type
  const stateOwned = story.sources.filter(s => s.ownership.includes("state") || s.ownership.includes("aligned"));
  const independent = story.sources.filter(s => s.ownership === "independent" || s.ownership.includes("public") || s.ownership.includes("independent"));
  const corporate = story.sources.filter(s => s.ownership.includes("corporate"));

  return (
    <div style={{
      width: 420, height: "100%", background: "#060d08ee",
      borderLeft: "1px solid #00ff8815",
      display: "flex", flexDirection: "column",
      backdropFilter: "blur(12px)",
      overflow: "hidden",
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
          }}>✕</button>
        </div>
        <div style={{ fontSize: 8, color: conf.color, letterSpacing: 1, marginBottom: 6 }}>{conf.label}</div>
        <div style={{ fontSize: 10, color: "#00ff8860", marginBottom: 2 }}>
          📍 {story.region} · {story.date} · {story.event_count} articles covering this
        </div>
      </div>
      
      {/* Scrollable content */}
      <div style={{ flex: 1, overflowY: "auto", padding: "14px 16px" }}>
        {/* The Story (what a 10-year-old reads) */}
        <div style={{
          fontSize: 13, color: "#e0ffe8", lineHeight: 1.7,
          padding: "12px 14px", background: "#0a1f0f",
          borderRadius: 6, border: "1px solid #00ff8815",
          marginBottom: 16,
        }}>
          {story.summary}
        </div>
        
        {/* Social Pulse */}
        {story.social_pulse && (
          <div style={{
            padding: "10px 12px", background: "#8b5cf610",
            border: "1px solid #8b5cf625", borderRadius: 6, marginBottom: 16,
          }}>
            <div style={{ fontSize: 9, color: "#8b5cf6", letterSpacing: 1, marginBottom: 4, fontWeight: 700 }}>
              💬 WHAT PEOPLE ARE SAYING ONLINE
            </div>
            <div style={{ fontSize: 11, color: "#d0ffe0", lineHeight: 1.5 }}>{story.social_pulse}</div>
          </div>
        )}
        
        {/* The Core Feature: Same story, different owners */}
        <div style={{ marginBottom: 12 }}>
          <div style={{
            fontSize: 10, letterSpacing: 2, color: "#00ff8860",
            marginBottom: 10, fontWeight: 700,
            paddingBottom: 6, borderBottom: "1px solid #00ff8815",
          }}>
            📰 THE SAME STORY, TOLD BY DIFFERENT OWNERS
          </div>
          
          <div style={{ fontSize: 10, color: "#94a3b8", marginBottom: 12, lineHeight: 1.5 }}>
            Below are news outlets covering this event. Each one is colored by <b style={{color:"#e0ffe8"}}>who owns or funds them</b>.
            Notice how the same facts get different framing depending on the owner's interests.
          </div>
          
          {story.sources.map((src, i) => (
            <SourceCard key={i} source={src} />
          ))}
        </div>
        
        {/* Ownership Legend */}
        <div style={{
          padding: "10px 12px", background: "#0a120c",
          border: "1px solid #1a2f1e", borderRadius: 6,
        }}>
          <div style={{ fontSize: 9, letterSpacing: 1, color: "#00ff8860", marginBottom: 8, fontWeight: 700 }}>
            🔑 OWNERSHIP COLOR KEY
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {Object.entries(OWNERSHIP_COLORS).filter(([k]) => 
              story.sources.some(s => s.ownership === k)
            ).map(([key, val]) => (
              <span key={key} style={{
                fontSize: 8, padding: "2px 6px", borderRadius: 3,
                background: val.bg + "20", color: val.bg, fontWeight: 700,
              }}>{val.label}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Day Selector ──
function DaySelector({ days, selected, onSelect }) {
  return (
    <div style={{ display: "flex", gap: 4 }}>
      <button onClick={() => onSelect(null)} style={{
        padding: "4px 10px", borderRadius: 3, fontSize: 9, fontFamily: "monospace",
        letterSpacing: 1, cursor: "pointer",
        background: !selected ? "#00ff8820" : "transparent",
        border: `1px solid ${!selected ? "#00ff88" : "#00ff8830"}`,
        color: !selected ? "#00ff88" : "#00ff8860",
        fontWeight: 700,
      }}>ALL</button>
      {days.map(d => (
        <button key={d} onClick={() => onSelect(d)} style={{
          padding: "4px 10px", borderRadius: 3, fontSize: 9, fontFamily: "monospace",
          letterSpacing: 1, cursor: "pointer",
          background: selected === d ? "#00ff8820" : "transparent",
          border: `1px solid ${selected === d ? "#00ff88" : "#00ff8830"}`,
          color: selected === d ? "#00ff88" : "#00ff8860",
        }}>DAY {days.indexOf(d) + 1}<br/><span style={{fontSize:7}}>{d}</span></button>
      ))}
    </div>
  );
}

// ── Feed List ──
function FeedList({ stories, selectedId, onSelect, selectedDay }) {
  const filtered = stories.filter(s => !selectedDay || s.date === selectedDay);
  return (
    <div style={{ flex: 1, overflowY: "auto", padding: "0 12px 12px" }}>
      {filtered.map(story => {
        const cat = CATEGORY_META[story.category] || CATEGORY_META.informational_narrative;
        const isSelected = story.id === selectedId;
        return (
          <div key={story.id} onClick={() => onSelect(story.id)} style={{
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
              📍 {story.region} · {story.date}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Main App ──
export default function App() {
  const [selectedId, setSelectedId] = useState(null);
  const [selectedDay, setSelectedDay] = useState(null);
  
  const selectedStory = STORIES.find(s => s.id === selectedId);
  const days = [...new Set(STORIES.map(s => s.date))].sort();
  
  return (
    <div style={{
      height: "100vh", width: "100vw",
      display: "flex", flexDirection: "column",
      background: "#060d08",
      fontFamily: "'JetBrains Mono', 'SF Mono', 'Fira Code', monospace",
      color: "#00ff88",
      overflow: "hidden",
    }}>
      {/* Header */}
      <div style={{
        padding: "10px 16px",
        borderBottom: "1px solid #00ff8815",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        background: "#060d08ee",
        backdropFilter: "blur(10px)",
        flexShrink: 0,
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
          <div style={{
            fontSize: 9, padding: "4px 10px", borderRadius: 3,
            border: "1px solid #22c55e40", color: "#22c55e",
            background: "#22c55e10", fontWeight: 700, letterSpacing: 1,
          }}>● LIVE</div>
        </div>
      </div>
      
      {/* Main content */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
        {/* Left panel: Feed */}
        <div style={{
          width: 300, borderRight: "1px solid #00ff8815",
          display: "flex", flexDirection: "column",
          background: "#060d08",
          flexShrink: 0,
        }}>
          <div style={{
            padding: "10px 12px", borderBottom: "1px solid #00ff8815",
          }}>
            <div style={{ fontSize: 9, letterSpacing: 2, color: "#00ff8860", fontWeight: 700 }}>
              ◈ TODAY'S EVENTS
            </div>
            <div style={{ fontSize: 8, color: "#00ff8830", marginTop: 2 }}>
              Click any event to see how different news owners cover it
            </div>
          </div>
          <FeedList stories={STORIES} selectedId={selectedId} onSelect={setSelectedId} selectedDay={selectedDay} />
        </div>
        
        {/* Center: Map */}
        <div style={{ flex: 1, position: "relative" }}>
          <MapView
            stories={STORIES}
            selectedId={selectedId}
            onSelect={setSelectedId}
            selectedDay={selectedDay}
          />
          
          {/* Map instruction overlay */}
          {!selectedId && (
            <div style={{
              position: "absolute", bottom: 16, left: "50%", transform: "translateX(-50%)",
              padding: "8px 16px", background: "#060d08dd", border: "1px solid #00ff8820",
              borderRadius: 6, fontSize: 10, color: "#00ff8860", letterSpacing: 1,
            }}>
              Click a hotspot on the map to see the story from every angle
            </div>
          )}
          
          {/* Category legend */}
          <div style={{
            position: "absolute", bottom: 16, right: 16,
            padding: "10px 12px", background: "#060d08dd",
            border: "1px solid #00ff8815", borderRadius: 6,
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
  );
}
