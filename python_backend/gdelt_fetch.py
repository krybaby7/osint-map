import csv
import io
import json
import logging
import platform
import subprocess
import urllib.parse
import zipfile
from typing import List, Dict

try:
    import pip_system_certs.wrapt_requests  # noqa: F401 — side-effect import, patches requests to use Windows cert store / Schannel
except ImportError:
    pass  # not installed; requests falls back to bundled certifi

import requests

try:
    import httpx as _httpx
except ImportError:
    _httpx = None

logger = logging.getLogger(__name__)

# GDELT DOC API (GEO API returns 404 as of March 2026)
GDELT_QUERY = "(Iran OR Israel OR Lebanon OR Syria OR Yemen OR Iraq OR Russia OR Ukraine)"
GDELT_URL = (
    "https://api.gdeltproject.org/api/v2/doc/doc"
    "?query=" + urllib.parse.quote(GDELT_QUERY)
    + "&mode=artlist&format=json&maxrecords=100&timespan=1440"
)

# Country centroids for mapping article titles to approximate coordinates
COUNTRY_COORDS = {
    "iran":     (32.43, 53.69),
    "israel":   (31.05, 34.85),
    "lebanon":  (33.85, 35.86),
    "syria":    (34.80, 38.99),
    "yemen":    (15.55, 48.52),
    "iraq":     (33.22, 43.68),
    "russia":   (61.52, 105.32),
    "ukraine":  (48.38, 31.17),
    "tehran":   (35.69, 51.39),
    "moscow":   (55.76, 37.62),
    "kyiv":     (50.45, 30.52),
    "gaza":     (31.50, 34.47),
    "beirut":   (33.89, 35.50),
    "damascus": (33.51, 36.29),
    "baghdad":  (33.31, 44.37),
    "jerusalem":(31.77, 35.23),
    "tel aviv": (32.08, 34.78),
    "houthi":   (15.35, 44.21),
    "crimea":   (44.95, 34.10),
    "donbas":   (48.00, 37.80),
    "hezbollah":(33.85, 35.86),
    "hamas":    (31.50, 34.47),
}

# GDELT 2.0 country codes that match our target regions
# Used as a fast pre-filter on ActionGeo_CountryCode (column 51)
TARGET_COUNTRY_CODES = {
    "IR",  # Iran
    "IS",  # Israel
    "LE",  # Lebanon
    "SY",  # Syria
    "YM",  # Yemen
    "IZ",  # Iraq
    "RS",  # Russia
    "UP",  # Ukraine
    "GZ",  # Gaza Strip
    "WE",  # West Bank
    "TU",  # Turkey (proxy corridor)
    "JO",  # Jordan
}


def fetch_gdelt_geo() -> List[Dict]:
    """Fetch GDELT article data. Uses PowerShell on Windows (bypasses Python SSL issues),
    falls back to requests-based proxy chain."""

    if platform.system() == "Windows":
        result = _fetch_via_powershell()
        if result:
            return result
        logger.warning("PowerShell fetch failed, trying httpx...")
        result = _fetch_via_httpx()
        if result:
            return result
        logger.warning("httpx fetch failed, falling back to requests proxy chain...")

    result = _fetch_via_requests()
    if result:
        return result

    logger.warning("All API attempts failed, trying GDELT Events CSV fallback...")
    return _fetch_via_csv()


def _fetch_via_powershell() -> List[Dict]:
    proc = None
    try:
        logger.info("Trying GDELT DOC API via PowerShell (Windows native TLS)...")
        ps_script = (
            "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; "
            "$ProgressPreference = 'SilentlyContinue'; "
            "try { "
            f"  $r = Invoke-RestMethod -Uri '{GDELT_URL}' -TimeoutSec 25 -ErrorAction Stop; "
            "  $r | ConvertTo-Json -Depth 10 -Compress "
            "} catch { "
            "  Write-Output ('CAUGHT_ERROR: ' + $_.Exception.Message); "
            "  exit 1 "
            "}"
        )
        proc = subprocess.run(
            ["powershell", "-NoProfile", "-Command", ps_script],
            capture_output=True, text=True, encoding='utf-8', timeout=35
        )
        if proc.returncode != 0:
            detail = (proc.stdout or proc.stderr or "(no output)")[:300]
            logger.warning(f"PowerShell exit code {proc.returncode}: {detail}")
            return []

        data = json.loads(proc.stdout)
        articles = data.get("articles", [])
        if not articles:
            logger.warning(f"PowerShell: GDELT DOC returned no articles (keys: {list(data.keys())})")
            return []

        logger.info(f"GDELT DOC fetch succeeded via PowerShell ({len(articles)} articles)")
        return _parse_articles(articles)
    except subprocess.TimeoutExpired:
        logger.warning("PowerShell GDELT fetch timed out (35s)")
        return []
    except json.JSONDecodeError as e:
        logger.warning(f"PowerShell: couldn't parse response as JSON: {e}")
        if proc and proc.stdout:
            logger.warning(f"PowerShell stdout (first 300 chars): {proc.stdout[:300]}")
        return []
    except Exception as e:
        logger.warning(f"PowerShell GDELT fetch error: {e}")
        return []


def _fetch_via_httpx() -> List[Dict]:
    if _httpx is None:
        return []
    try:
        import ssl
        logger.info("Trying GDELT DOC via httpx (Windows Schannel SSL)...")
        ssl_ctx = ssl.create_default_context()
        with _httpx.Client(verify=ssl_ctx, timeout=20) as client:
            res = client.get(GDELT_URL, headers={
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            })
            res.raise_for_status()
            data = res.json()
        articles = data.get("articles", [])
        if not articles:
            logger.warning("httpx: GDELT DOC returned no articles")
            return []
        logger.info(f"GDELT DOC fetch succeeded via httpx ({len(articles)} articles)")
        return _parse_articles(articles)
    except Exception as e:
        logger.warning(f"httpx GDELT fetch failed: {e}")
        return []


def _fetch_via_requests() -> List[Dict]:
    headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'}
    session = requests.Session()
    session.headers.update(headers)

    attempts = [
        ("AllOrigins", f"https://api.allorigins.win/raw?url={urllib.parse.quote(GDELT_URL, safe='')}"),
        ("corsproxy.io", f"https://corsproxy.io/?{urllib.parse.quote(GDELT_URL, safe='=&?')}"),
        ("Direct", GDELT_URL),
    ]

    last_err = None
    for name, fetch_url in attempts:
        try:
            logger.info(f"Trying GDELT DOC via {name}...")
            res = session.get(fetch_url, timeout=15)
            res.raise_for_status()
            data = res.json()
            articles = data.get("articles", [])
            if not articles:
                logger.warning(f"{name} returned no articles, trying next...")
                continue
            logger.info(f"GDELT DOC fetch succeeded via {name} ({len(articles)} articles)")
            return _parse_articles(articles)
        except Exception as e:
            logger.warning(f"{name} failed: {e}")
            last_err = e

    logger.error(f"All GDELT fetch attempts failed. Last error: {last_err}")
    return []


def _fetch_via_csv() -> List[Dict]:
    """Fallback: fetch GDELT 2.0 Events CSV from data.gdeltproject.org.
    Different infrastructure from api.gdeltproject.org — more reliable when the API is down.

    GDELT 2.0 Event CSV column indices (0-based):
        6  = Actor1Name          (human-readable, e.g. "IRAN")
        16 = Actor2Name          (human-readable, e.g. "UNITED STATES")
        30 = GoldsteinScale      (-10.0 to +10.0)
        50 = ActionGeo_FullName  (e.g. "Tehran, Tehran, Iran")
        51 = ActionGeo_CountryCode (FIPS 2-letter, e.g. "IR")
        53 = ActionGeo_Lat
        54 = ActionGeo_Long
        57 = SOURCEURL
    """
    try:
        logger.info("Trying GDELT Events CSV from data.gdeltproject.org...")
        ua = {'User-Agent': 'Mozilla/5.0'}

        # Step 1: get latest update manifest (3 lines: export, mentions, gkg)
        resp = requests.get(
            "http://data.gdeltproject.org/gdeltv2/lastupdate.txt",
            timeout=15, headers=ua,
        )
        resp.raise_for_status()

        lines = [ln.strip() for ln in resp.text.strip().splitlines() if ln.strip()]
        if not lines:
            logger.warning("GDELT lastupdate.txt was empty")
            return []

        export_url = lines[0].split()[-1]  # last field on line 0 is the zip URL
        logger.info(f"Downloading GDELT export: {export_url}")

        # Step 2: download the events zip
        zip_resp = requests.get(export_url, timeout=30, headers=ua)
        zip_resp.raise_for_status()

        # Step 3: parse tab-delimited CSV inside the zip
        target_places = set(COUNTRY_COORDS.keys())
        events = []

        with zipfile.ZipFile(io.BytesIO(zip_resp.content)) as zf:
            csv_name = zf.namelist()[0]
            with zf.open(csv_name) as f:
                reader = csv.reader(
                    io.TextIOWrapper(f, encoding='utf-8', errors='replace'),
                    delimiter='\t',
                )
                for row in reader:
                    if len(row) < 58:
                        continue

                    # --- MATCHING ---
                    # Primary: ActionGeo_CountryCode (fast, reliable)
                    geo_cc = row[51].strip().upper()
                    # Secondary: text-match Actor names + ActionGeo_FullName
                    actor1_name = row[6].strip().lower()   # Actor1Name
                    actor2_name = row[16].strip().lower()   # Actor2Name
                    geo_fullname = row[50].strip().lower()  # ActionGeo_FullName

                    # Fast path: country code match
                    cc_match = geo_cc in TARGET_COUNTRY_CODES

                    # Slow path: keyword match across name fields
                    combined_text = f"{actor1_name} {actor2_name} {geo_fullname}"
                    keyword_match = any(place in combined_text for place in target_places)

                    if not cc_match and not keyword_match:
                        continue

                    # --- COORDINATES ---
                    try:
                        lat = float(row[53])
                        lng = float(row[54])
                        if lat == 0.0 and lng == 0.0:
                            raise ValueError("null island")
                    except (ValueError, IndexError):
                        # Fall back to keyword → centroid lookup
                        lat, lng = _extract_coords(combined_text)

                    # --- GOLDSTEIN SCALE ---
                    try:
                        goldstein = float(row[30])
                    except (ValueError, IndexError):
                        goldstein = 0.0

                    # --- BUILD TITLE ---
                    # Use Actor names for a readable title; fall back to geo name
                    a1_display = row[6].strip() or row[5].strip()   # Name, else Code
                    a2_display = row[16].strip() or row[15].strip()
                    if a1_display and a2_display:
                        title = f"{a1_display} → {a2_display}"
                    elif a1_display:
                        title = a1_display
                    else:
                        title = geo_fullname.title() or "Unknown Event"

                    # Append geo context if available and not already in title
                    geo_short = row[50].strip()
                    if geo_short and geo_short.lower() not in title.lower():
                        title = f"{title} [{geo_short}]"

                    source_url = row[57].strip() if len(row) > 57 else ""

                    events.append({
                        "title": title,
                        "source_url": source_url,
                        "lat": lat,
                        "lng": lng,
                        "goldstein": goldstein,
                    })

                    if len(events) >= 150:
                        break

        if events:
            logger.info(f"GDELT Events CSV fetch succeeded ({len(events)} events)")
        else:
            logger.warning("GDELT Events CSV: no matching events in latest 15-min batch")
            # Try one more batch (the previous 15 minutes)
            events = _fetch_previous_csv_batch(ua, target_places)

        return events

    except Exception as e:
        logger.warning(f"GDELT Events CSV fetch failed: {e}")
        return []


def _fetch_previous_csv_batch(ua: dict, target_places: set) -> List[Dict]:
    """If the latest 15-min batch had zero matches, try fetching the
    master file list and grabbing the second-to-last export."""
    try:
        logger.info("Trying previous GDELT CSV batch...")
        resp = requests.get(
            "http://data.gdeltproject.org/gdeltv2/lastupdate.txt",
            timeout=15, headers=ua,
        )
        resp.raise_for_status()

        # The lastupdate.txt only has the *latest* batch.
        # To get the previous one, we'd need the masterfilelist.
        # For simplicity, we just log and return empty — the pipeline
        # will pick up events on the next 30-60s cycle.
        logger.info("Previous batch retrieval not yet implemented; pipeline will retry next cycle")
        return []
    except Exception as e:
        logger.warning(f"Previous batch fetch failed: {e}")
        return []


def _extract_coords(title: str) -> tuple:
    """Extract approximate lat/lng from country/city mentions in article title."""
    title_lower = title.lower()
    for place, coords in COUNTRY_COORDS.items():
        if place in title_lower:
            return coords
    # Default to Middle East center if no country match
    return (33.0, 44.0)


def _parse_articles(articles: list) -> List[Dict]:
    raw_events = []
    for article in articles:
        title = article.get("title", "Unknown")
        url = article.get("url", "")
        lat, lng = _extract_coords(title)

        raw_events.append({
            "title": title,
            "source_url": url,
            "lat": lat,
            "lng": lng,
        })
    return raw_events
