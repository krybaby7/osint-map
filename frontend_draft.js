// NEW IMPORTS
// Add to <head>:
// <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>

// NEW CONFIG
const _S_URL = 'https://oglmynzhoommjgztvaok.supabase.co';
const _S_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9nbG15bnpob29tbWpnenR2YW9rIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI0MDMzMDMsImV4cCI6MjA4Nzk3OTMwM30.lD1Mx3mCbHHP1GXdqI1GlH8ozi1yiIFzVt4ajHfiYu8';
const supabase = supabase.createClient(_S_URL, _S_KEY);


// NEW SCAN ALL LOGIC
async function scanAll() {
    if (S.scanning) return; S.scanning = true;
    const btn = document.getElementById('bs');
    btn.disabled = true; btn.innerHTML = '<span class="spin"></span> SCANNING...';
    setSt('live', 'TRIGGERING CLOUD AGENT...'); showPB(true); S.feed = []; setPB(20);

    try {
        // 1. Trigger the Edge Function
        const { data: edgeData, error: edgeErr } = await supabase.functions.invoke('scan-sources', {
            method: 'POST',
        });

        if (edgeErr) {
            console.warn("Edge function returned error, might be rate limited. Fetching existing DB data anyway...", edgeErr);
        } else {
            setSt('live', 'CLOUD AGENT COMPLETE, FETCHING DATA...');
        }
        setPB(50);

        // 2. Fetch processed events from DB
        const { data: events, error: evErr } = await supabase.from('events').select('*').order('event_timestamp', { ascending: false }).limit(200);
        if (!evErr && events) {
            // Clear old event layers
            S.layers['gdelt-conflict'].grp.clearLayers(); S.layers['gdelt-conflict'].data = [];
            S.layers['gdelt-diplomacy'].grp.clearLayers(); S.layers['gdelt-diplomacy'].data = [];
            S.layers['gdelt-nuclear'].grp.clearLayers(); S.layers['gdelt-nuclear'].data = [];

            events.forEach(e => {
                let lyKey = 'gdelt-conflict';
                let col = '#ff3366';
                if (e.category === 'DIPLOMATIC') { lyKey = 'gdelt-diplomacy'; col = '#3b82f6'; }
                if (e.category === 'NUCLEAR') { lyKey = 'gdelt-nuclear'; col = '#8b5cf6'; }

                const ly = S.layers[lyKey];
                const pop = `<div style="font-family:'JetBrains Mono', monospace;">
              <span class="ptag" style="background:${col}20;color:${col};padding:2px 4px;border-radius:3px">${e.category}</span>
              <div class="pt" style="margin-top:8px">${e.title}</div>
              <div class="pm">LAT: ${e.lat.toFixed(4)} | LNG: ${e.lng.toFixed(4)}</div>
              ${e.source_url ? `<div style="margin-top:6px;padding-top:6px;border-top:1px solid rgba(0,255,136,0.2)"><a class="pl" href="${e.source_url}" target="_blank" style="color:var(--green);font-weight:bold;text-decoration:none">→ View Source Article</a></div>` : ''}
              </div>`;
                ly.grp.addLayer(mkr(e.lat, e.lng, col, 10, pop));
                ly.data.push({ title: e.title, lat: e.lat, lng: e.lng, url: e.source_url, category: e.category, color: col });

                // Add to Feed
                addFeed([{ title: e.title, url: e.source_url, category: e.category, color: col, date: e.event_timestamp, lat: e.lat, lng: e.lng }]);
            });
            document.getElementById('c-gdelt-conflict').textContent = S.layers['gdelt-conflict'].data.length;
            document.getElementById('c-gdelt-diplomacy').textContent = S.layers['gdelt-diplomacy'].data.length;
            document.getElementById('c-gdelt-nuclear').textContent = S.layers['gdelt-nuclear'].data.length;
        }

        setPB(70);

        // 3. Fetch Aircrafts
        const { data: aircrafts } = await supabase.from('aircraft_snapshots').select('*');
        if (aircrafts) {
            const ly = S.layers['aviation-aircraft'];
            ly.grp.clearLayers(); ly.data = [];
            const coMap = { 'tanker': '#3b82f6', 'awacs': '#a855f7', 'cargo': '#22c55e', 'isr': '#f97316', 'israeli': '#eab308' };

            aircrafts.forEach(ac => {
                const col = coMap[ac.type] || '#cbd5e1';
                const encodedQuery = encodeURIComponent(`What is the role of ${ac.airframe} ${ac.type} aircraft in the Middle East conflict and who does it belong to callsign ${ac.callsign}`);
                const popHtml = `<div class="aviation-popup">
                  <span class="ptag" style="background:${col}20;color:${col}">${ac.type.toUpperCase()}</span>
                  <div class="pt" style="font-size:14px">${ac.callsign}</div>
                  <div class="aviation-stat"><span>Hex:</span> <span>${ac.hex || 'N/A'}</span></div>
                  <div class="aviation-stat"><span>Type:</span> <span>${ac.airframe || 'Unknown'}</span></div>
                  <div class="aviation-stat"><span>Alt:</span> <span>${ac.altitude} ft</span></div>
                  <div class="aviation-stat"><span>Speed:</span> <span>${ac.speed} kts</span></div>
                  <div style="margin-top:8px;text-align:center;">
                    <a href="https://www.perplexity.ai/search?q=${encodedQuery}" target="_blank" style="color:var(--cyan);font-size:10px;text-decoration:none;border:1px solid var(--cyan);padding:4px 8px;border-radius:4px;display:inline-block;">More Info ↗</a>
                  </div>
              </div>`;

                const marker = L.marker([ac.lat, ac.lng], { icon: getPlaneIcon(col, ac.heading) }).bindPopup(popHtml, { maxWidth: 250 });
                ly.grp.addLayer(marker);
                ly.data.push(ac);
            });
            document.getElementById('c-aviation-aircraft').textContent = ly.data.length;
        }

        setPB(85);

        // 4. Fetch Airports
        const { data: airports } = await supabase.from('airports').select('*');
        if (airports) {
            const ly = S.layers['aviation-airports'];
            ly.grp.clearLayers(); ly.data = [];

            airports.forEach(ap => {
                let col = '#22c55e'; // Green normally
                if (ap.status === 'Closed' || ap.cancellations_pct > 50) col = '#ef4444'; // Red
                else if (ap.status === 'Restricted' || ap.cancellations_pct > 15) col = '#eab308'; // Yellow

                const rSz = ap.status === 'Closed' ? 24 : 16;
                const m = L.marker([ap.lat, ap.lng], {
                    icon: L.divIcon({
                        className: 'airport-circle',
                        html: `<div style="width:100%;height:100%;border-radius:50%;background-color:${col}40;border-color:${col}"></div>`,
                        iconSize: [rSz, rSz], iconAnchor: [rSz / 2, rSz / 2]
                    })
                });

                m.on('click', () => {
                    openAirportDashboard(ap.name, ap.status, ap.cancellations_pct, ap.arrivals_24h, ap.departures_24h);
                });
                m.bindTooltip(`${ap.name} (${ap.cancellations_pct}% Canc)`, { direction: 'top', offset: [0, -rSz / 2] });
                ly.grp.addLayer(m);
                ly.data.push(ap);
            });
            document.getElementById('c-aviation-airports').textContent = ly.data.length;
        }

        setPB(100); updStats(); renderFeed(); calcThreat();
        const tot = Object.values(S.layers).reduce((s, l) => s + l.data.length, 0);
        setSt('live', 'SCAN COMPLETE — ' + tot + ' MARKERS');
        document.getElementById('lu').textContent = 'LAST UPDATE: ' + new Date().toLocaleTimeString();

    } catch (e) {
        console.error(e); setSt('error', 'SCAN FAILED: ' + e.message);
    }

    setTimeout(() => showPB(false), 1500);
    btn.disabled = false; btn.innerHTML = '⟳ SCAN ALL SOURCES'; S.scanning = false;
}

// NOTE: aiFetch(), socialFetch(), and airspaceFetch() logic is unchanged for now until they are moved to the backend
