export default function DaySelector({ days, selected, onSelect }) {
    if (!days || days.length === 0) return null;

    return (
        <div style={{ display: "flex", gap: 4, overflowX: "auto" }}>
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
                }}>DAY {days.indexOf(d) + 1}<br /><span style={{ fontSize: 7 }}>{d}</span></button>
            ))}
        </div>
    );
}
