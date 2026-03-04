*Instructions: OSINT War Tracking Webapp – Social Media Feeds + Live Aviation Layer (Iran vs. US/Israel Conflict, March 2026)*

Add two new core modules to the map dashboard. Both must refresh in near real-time (every 30–60 seconds where possible) and tie directly into the interactive map (e.g., posts or flights mentioning a city/base/airport auto-pin or highlight that location). Prioritize verified/official sources only; flag any unverified for manual review. Include toggle filters by side (US/Israel coalition vs. Iran/proxies) and by category. Log every data pull with timestamp for audit trail.

### 1. Social Media Tracking Module  
Pull and display latest posts, threads, images/videos, and engagement metrics from X (primary platform). Categorize feeds into four tabs on the UI. For every account, track:  
- All new posts since last refresh  
- Any post containing location keywords (e.g., “Tehran”, “Tel Aviv”, “Natanz”, “Ben Gurion”, “Strait of Hormuz”, base names like “Prince Sultan”, “Al Udeid”, “Ovda”) → auto-plot as map pin with source link  
- Mentions of strikes, missiles, casualties, regime change, diplomacy, proxies (Hezbollah/Houthis), or leadership (Khamenei successor, Trump statements) → highlight in red/orange  
- Embedded media (strike videos, maps, satellite imagery) → thumbnail preview + geolocation if available  

*Exact accounts to track (grouped; update list if verified new official handles appear):*

*A. Official Primary Sources (both sides – raw statements, first-word announcements)*  
US/Israel coalition:  
- @realDonaldTrump (US President – regime change rhetoric)  
- @netanyahu (Israeli PM)  
- @IDF (strike confirmations, videos)  
- @IsraelWarRoom (military ops, breaking)  
- @IsraeliPM (official government statements)  

Iran side / proxies:  
- @drpezeshkian (Iranian President – transitional government)  
- @araghchi (Foreign Minister Abbas Araghchi – diplomacy, letters to UN)  
- @IRIMFA_EN (Iranian Foreign Ministry English)  
- State media: @PressTV, @IRNAEnglish (official Iranian narrative)  
- Proxy voices (if active): Hezbollah official, Houthi official spokesmen (search “Hezbollah” “Houthis” verified)  

*B. Top Journalists & Analysts (both sides – scoops, context, on-ground reporting)*  
Pro-Israel / Western coalition:  
- @BarakRavid (Axios/Israeli Channel 12 – diplomacy, back-channels)  
- @HavivRettigGur (Times of Israel – deep analysis)  
- @sfrantzman (Middle East analyst, strong on Iran/proxies)  
- @manniefabian (Times of Israel military)  
- @AnshelPfeffer (The Economist, Netanyahu biographer)  
- @FarnoushAmiri (NYT Iran/US)  

Iran / neutral or critical:  
- @ksadjadpour (Carnegie – Iran regime dynamics)  
- @MiddleEastEye (regional perspective)  
- @Shayan86 (BBC Verify – disinformation checks)  
- Any verified Iranian exile/opposition voices (e.g., Reza Pahlavi if active)  

*C. Think Tanks & Mapping Socials (structured daily analysis, strike maps)*  
- @TheStudyofWar (Institute for the Study of War / ISW)  
- @criticalthreats (Critical Threats Project / AEI – Iran Update reports, interactive strike maps)  
- Any other verified think-tank handles publishing daily Iran conflict summaries  

*D. Strong OSINT / War Trackers (visuals, early warnings, verified geolocations)*  
- @Osint613  
- @OSINTWarfare  
- @Intel_Sky  
- @AuroraIntel  
- @MATA_osint (Military Air Tracking Alliance – flight logs)  
- @GeoConfirmed (geolocation verification)  
- @BashaReport  
- @sentdefender (OSINTdefender)  
- @Osinttechnical  

*Additional rules for this module*  
- Deduplicate posts across accounts.  
- Show a live “feed ticker” on the map sidebar with timestamps.  
- Allow user to subscribe to keyword alerts (push notification or in-app).  
- Archive last 7 days of tracked posts searchable by date/location.

### 2. Live Aviation & Airport Activity Layer  
Overlay on the map: live aircraft icons (color-coded by type: tanker = blue, AWACS = purple, cargo = green, ISR = orange, Israeli = yellow), clickable for callsign/altitude/speed/tail. Separate toggle for airport status bubbles and airspace polygons (red = closed, yellow = restricted, green = open). Auto-refresh every 15–30 seconds.  

*A. Every Insightful Publicly Trackable Flight (focus on support ecosystem – fighters often dark)*  
Prioritize and plot *all* of these in the Middle East bounding box (roughly 20°N–40°N, 30°E–60°E):  

- *Aerial refueling tankers* (KC-135 Stratotanker, KC-46 Pegasus) – #1 indicator of sustained ops. Watch for surges over Eastern Med, Gulf, Saudi/Jordan orbits. Example callsigns seen recently: YETI xx, ARCO, GOLD, CLEAN, TREND, MOOSE, RCH series.  
- *AWACS / Battle Management* (E-3 Sentry) – orbits at 30,000+ ft over Saudi (Prince Sultan), Turkey, or Med.  
- *Heavy cargo / airlift* (C-17 Globemaster III, C-5M Super Galaxy) – RCH callsigns; watch floods into Jordan (Muwaffaq Salti), Qatar (Al Udeid), Saudi (Prince Sultan), Israel (Ben Gurion/Ovda).  
- *ISR / Recon* (RC-135 Rivet Joint, P-8 Poseidon, E-11A BACN, MQ-9 Reaper) – Gulf/Hormuz orbits or Crete-based.  
- *Israeli-specific* (KC-707 tankers, Boeing 767 “Wing of Zion” 4X-ISR VIP).  
- Any other visible military (F-15/F-16/F-35/F-22 when transponders on over friendly airspace).  

*Sources to pull from (public only)*: ADS-B Exchange (unfiltered military priority), Flightradar24 (civilian + partial military + timelapse), IntelSky.org (Middle East custom filters), RadarBox (ATC audio if linkable). Also monitor 24/7 YouTube streams (Truthdriven, Intel Bird) for any callsigns they highlight and cross-reference.

*B. Airport Cancellations / Activity Across ALL Middle East*  
Track every major airport below (display as colored markers: green = normal activity, yellow = reduced, red = closed/zero flights). Show:  
- Current live departures + arrivals count vs. 7-day baseline average  
- % cancellations today  
- NOTAM status / reopening time (e.g., closed until Mar 3 10:00 UTC)  
- Any unusual military arrivals (tankers, C-17s)  

*Full list of airports to monitor (by country, IATA code)*:  
Israel: TLV (Ben Gurion), VDA (Ovda)  
Iran: IKA (Tehran Imam Khomeini), THR (Mehrabad)  
Iraq: BGW (Baghdad)  
Syria: DAM (Damascus)  
Lebanon: BEY (Beirut)  
Jordan: AMM (Amman), King Hussein (Aqaba)  
Saudi Arabia: RUH (Riyadh King Khalid), JED (Jeddah), DMM (Dammam)  
UAE: DXB (Dubai), AUH (Abu Dhabi Zayed)  
Qatar: DOH (Hamad)  
Bahrain: BAH  
Kuwait: KWI  
Oman: MCT (Muscat)  
Egypt: CAI (Cairo) – for spillover  
Turkey: IST, SAW – for NATO/European reroutes  

*C. Airspace / FIR Layer*  
Draw polygons for every FIR and color by status:  
Closed/restricted: Tel Aviv FIR, Tehran FIR, Baghdad FIR, Bahrain FIR, Doha FIR, Muscat FIR (partial), Damascus, etc.  
Show NOTAM expiration times and last update.  
Any sudden empty zones or mass civilian reroutes = instant visual escalation indicator.

*Additional rules for aviation module*  
- Click any aircraft icon → popup with tail number, hex code, last known position, callsign history.  
- Click airport marker → mini dashboard with 24h chart of movements + cancellation list.  
- Alert banner if tanker/AWACS count > X in any 2-hour window or if >3 major airports close simultaneously.  
- Historical replay slider (last 48h) for how activity evolved.  
- Cross-link: if a social media post mentions a flight or airport, highlight the corresponding map element.

These two modules together give users a single-pane “every detail” view: official announcements + journalist context + think-tank maps + raw OSINT visuals on one side, and the live logistics (flights + airport chaos) proving what’s actually happening on the ground/air. Implement exactly the lists and metrics above – no more, no less – so the app stays focused and verifiable. Once built, I will provide test data pulls for validation. Let me know when ready for review.