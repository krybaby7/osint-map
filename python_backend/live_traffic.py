from __future__ import annotations

import asyncio
import json
import logging
import re
import time
from contextlib import suppress
from dataclasses import dataclass
from datetime import datetime, timezone
from threading import Lock
from typing import Any

import requests

try:
    import websockets
except ImportError:  # pragma: no cover - handled at runtime when dependency is missing.
    websockets = None

import config

logger = logging.getLogger(__name__)

OPENSKY_TOKEN_URL = "https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token"
OPENSKY_STATES_URL = "https://opensky-network.org/api/states/all"
AISSTREAM_URL = "wss://stream.aisstream.io/v0/stream"

AIRCRAFT_CATEGORY_LABELS = {
    0: "No category",
    1: "No info",
    2: "Light",
    3: "Small",
    4: "Large",
    5: "High vortex",
    6: "Heavy",
    7: "High performance",
    8: "Rotorcraft",
    9: "Glider",
    10: "Lighter than air",
    11: "Parachute",
    12: "Ultralight",
    13: "Reserved",
    14: "Unmanned",
    15: "Space",
    16: "Surface vehicle",
    17: "Point obstacle",
    18: "Cluster obstacle",
    19: "Line obstacle",
}

AIRCRAFT_CLASSIFIERS = (
    ("tanker", re.compile(r"^(QID|MOBIL|SHELL|GOLD|BLUE|NCHO|OILER|PEGAS|MMF)", re.IGNORECASE)),
    ("awacs", re.compile(r"^(NATO|SENTRY|MAGMA|DRGN|FOCUS|DARKSTAR)", re.IGNORECASE)),
    ("isr", re.compile(r"^(FORTE|SPUR|JAKE|BRIO|ARTEMIS|TOPAZ|CL60)", re.IGNORECASE)),
    ("cargo", re.compile(r"^(RCH|REACH|CMB|RRR|ADB|ASCOT|BOXER|MOOSE|SAM)", re.IGNORECASE)),
)

AIRCRAFT_CLASS_LABELS = {
    "tanker": "Tanker",
    "awacs": "AWACS",
    "isr": "ISR",
    "cargo": "Cargo",
    "support": "Support",
    "aircraft": "Aircraft",
}

VESSEL_TYPE_LABELS = {
    30: "Fishing",
    31: "Towing",
    32: "Towing long",
    33: "Dredging",
    34: "Diving ops",
    35: "Military ops",
    36: "Sailing",
    37: "Pleasure craft",
    50: "Pilot",
    51: "Search and rescue",
    52: "Tug",
    53: "Port tender",
    54: "Pollution control",
    55: "Law enforcement",
    56: "Local vessel",
    57: "Spare",
    58: "Medical",
    59: "Special craft",
    60: "Passenger",
    70: "Cargo",
    80: "Tanker",
    90: "Other",
}

VESSEL_CLASS_LABELS = {
    "naval": "Naval",
    "tanker": "Tanker",
    "cargo": "Cargo",
    "passenger": "Passenger",
    "service": "Service",
    "maritime": "Maritime",
}

NAVAL_NAME_RE = re.compile(r"^(USS|USNS|HMS|RFA|FS|ITS|TCG|INS|ROKS|KRI|PNS|NNS|BNS|ENS)\b", re.IGNORECASE)
POSITION_MESSAGE_TYPES = {
    "PositionReport",
    "StandardClassBPositionReport",
    "ExtendedClassBPositionReport",
    "LongRangeAisBroadcastMessage",
}
STATIC_MESSAGE_TYPES = {"ShipStaticData", "StaticDataReport"}
AISSTREAM_FILTER_MESSAGE_TYPES = sorted(POSITION_MESSAGE_TYPES | STATIC_MESSAGE_TYPES)


@dataclass(frozen=True)
class BoundingBox:
    south: float
    west: float
    north: float
    east: float

    def rounded(self) -> tuple[float, float, float, float]:
        return (
            round(self.south, 2),
            round(self.west, 2),
            round(self.north, 2),
            round(self.east, 2),
        )

    def contains(self, lat: float | None, lng: float | None) -> bool:
        if lat is None or lng is None:
            return False
        return self.south <= lat <= self.north and self.west <= lng <= self.east

    def to_dict(self) -> dict[str, float]:
        return {
            "south": self.south,
            "west": self.west,
            "north": self.north,
            "east": self.east,
        }


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _isoformat(value: datetime | None) -> str | None:
    if value is None:
        return None
    return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def _coerce_float(value: Any) -> float | None:
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _coerce_int(value: Any) -> int | None:
    if value is None or value == "":
        return None
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return None


def _normalize_callsign(value: Any) -> str | None:
    if not value:
        return None
    cleaned = str(value).strip()
    return cleaned or None


def _meters_to_feet(value: Any) -> int | None:
    meters = _coerce_float(value)
    if meters is None:
        return None
    return round(meters * 3.28084)


def _meters_per_second_to_knots(value: Any) -> int | None:
    meters_per_second = _coerce_float(value)
    if meters_per_second is None:
        return None
    return round(meters_per_second * 1.94384)


def _heading(value: Any) -> int | None:
    degrees = _coerce_float(value)
    if degrees is None:
        return None
    return round(degrees) % 360


def _parse_bbox(raw_bbox: str) -> BoundingBox:
    fallback = BoundingBox(12.0, 20.0, 46.0, 66.0)
    try:
        south, west, north, east = [float(piece.strip()) for piece in raw_bbox.split(",")]
    except (TypeError, ValueError):
        logger.warning("Invalid LIVE_TRACK_DEFAULT_BBOX=%s. Falling back to %s", raw_bbox, fallback)
        return fallback
    return BoundingBox(
        south=max(-90.0, min(90.0, min(south, north))),
        west=max(-180.0, min(180.0, min(west, east))),
        north=max(-90.0, min(90.0, max(south, north))),
        east=max(-180.0, min(180.0, max(west, east))),
    )


def resolve_bbox(
    south: float | None = None,
    west: float | None = None,
    north: float | None = None,
    east: float | None = None,
) -> BoundingBox:
    if None in {south, west, north, east}:
        return DEFAULT_BBOX
    return BoundingBox(
        south=max(-90.0, min(90.0, min(float(south), float(north)))),
        west=max(-180.0, min(180.0, min(float(west), float(east)))),
        north=max(-90.0, min(90.0, max(float(south), float(north)))),
        east=max(-180.0, min(180.0, max(float(west), float(east)))),
    )


def _classify_aircraft(callsign: str | None, category_code: int | None, origin_country: str | None) -> str:
    normalized = (callsign or "").strip().upper()
    for label, pattern in AIRCRAFT_CLASSIFIERS:
        if normalized and pattern.match(normalized):
            return label

    if category_code in {5, 6, 7}:
        return "cargo"
    if category_code in {4, 8} and origin_country and "United States" in origin_country:
        return "support"
    return "aircraft"


class OpenSkyClient:
    def __init__(self) -> None:
        self.client_id = config.OPENSKY_CLIENT_ID
        self.client_secret = config.OPENSKY_CLIENT_SECRET
        self.ttl_seconds = max(5, config.LIVE_TRACK_FLIGHTS_TTL_SECONDS)
        self.max_results = max(10, config.LIVE_TRACK_MAX_RESULTS)
        self._lock = Lock()
        self._access_token: str | None = None
        self._token_expires_at = 0.0
        self._snapshot_cache: dict[tuple[float, float, float, float], dict[str, Any]] = {}

    @property
    def configured(self) -> bool:
        return bool(self.client_id and self.client_secret)

    def fetch_snapshot(self, bbox: BoundingBox) -> tuple[list[dict[str, Any]], dict[str, Any]]:
        base_meta = {
            "provider": "OpenSky Network",
            "configured": self.configured,
            "cached": False,
            "count": 0,
            "error": None,
            "last_success_at": None,
        }
        if not self.configured:
            base_meta["error"] = "Set OPENSKY_CLIENT_ID and OPENSKY_CLIENT_SECRET to enable live flights."
            return [], base_meta

        cache_key = bbox.rounded()
        now_monotonic = time.monotonic()
        with self._lock:
            cached = self._snapshot_cache.get(cache_key)
            if cached and now_monotonic - cached["stored_at"] <= self.ttl_seconds:
                meta = dict(cached["meta"])
                meta["cached"] = True
                return [dict(item) for item in cached["items"]], meta

        try:
            access_token = self._get_access_token()
            payload = self._fetch_states(bbox, access_token)
        except Exception as exc:  # pragma: no cover - network failures depend on runtime environment.
            logger.warning("OpenSky fetch failed: %s", exc)
            base_meta["error"] = str(exc)
            return [], base_meta

        states = payload.get("states") or []
        fetched_at = _utc_now()
        items = [
            normalized
            for normalized in (self._normalize_state(state, fetched_at) for state in states)
            if normalized is not None
        ]
        items.sort(
            key=lambda item: (
                {"tanker": 5, "awacs": 4, "isr": 3, "cargo": 2, "support": 1, "aircraft": 0}.get(item["classification"], 0),
                item.get("speed_knots") or 0,
                item.get("altitude_ft") or 0,
            ),
            reverse=True,
        )
        items = items[: self.max_results]

        meta = {
            **base_meta,
            "count": len(items),
            "last_success_at": _isoformat(fetched_at),
        }
        with self._lock:
            self._snapshot_cache[cache_key] = {
                "stored_at": now_monotonic,
                "items": [dict(item) for item in items],
                "meta": dict(meta),
            }
        return items, meta

    def _get_access_token(self, *, force_refresh: bool = False) -> str:
        with self._lock:
            if (
                not force_refresh
                and self._access_token
                and time.monotonic() < self._token_expires_at - 60
            ):
                return self._access_token

        response = requests.post(
            OPENSKY_TOKEN_URL,
            data={
                "grant_type": "client_credentials",
                "client_id": self.client_id,
                "client_secret": self.client_secret,
            },
            timeout=15,
        )
        if response.status_code >= 400:
            raise RuntimeError(f"OpenSky token request failed ({response.status_code}): {response.text[:180]}")

        payload = response.json()
        access_token = payload.get("access_token")
        expires_in = _coerce_int(payload.get("expires_in")) or 300
        if not access_token:
            raise RuntimeError("OpenSky token response did not include an access_token.")

        with self._lock:
            self._access_token = access_token
            self._token_expires_at = time.monotonic() + expires_in
            return access_token

    def _fetch_states(self, bbox: BoundingBox, access_token: str) -> dict[str, Any]:
        params = {
            "lamin": bbox.south,
            "lomin": bbox.west,
            "lamax": bbox.north,
            "lomax": bbox.east,
            "extended": 1,
        }
        headers = {"Authorization": f"Bearer {access_token}"}
        response = requests.get(OPENSKY_STATES_URL, params=params, headers=headers, timeout=20)
        if response.status_code == 401:
            refreshed = self._get_access_token(force_refresh=True)
            headers["Authorization"] = f"Bearer {refreshed}"
            response = requests.get(OPENSKY_STATES_URL, params=params, headers=headers, timeout=20)
        if response.status_code >= 400:
            raise RuntimeError(f"OpenSky states request failed ({response.status_code}): {response.text[:180]}")
        return response.json()

    def _normalize_state(self, state: list[Any], fetched_at: datetime) -> dict[str, Any] | None:
        if len(state) < 17:
            return None

        lng = _coerce_float(state[5])
        lat = _coerce_float(state[6])
        if lat is None or lng is None:
            return None

        callsign = _normalize_callsign(state[1])
        category_code = _coerce_int(state[17]) if len(state) > 17 else None
        classification = _classify_aircraft(callsign, category_code, state[2] if len(state) > 2 else None)
        last_contact = _coerce_int(state[4])
        age_seconds = None
        if last_contact is not None:
            age_seconds = max(0, int(fetched_at.timestamp()) - last_contact)

        return {
            "id": (state[0] or "").upper(),
            "icao24": (state[0] or "").upper(),
            "callsign": callsign,
            "label": callsign or (state[0] or "").upper(),
            "origin_country": state[2],
            "lat": lat,
            "lng": lng,
            "altitude_ft": _meters_to_feet(state[13] if len(state) > 13 and state[13] is not None else state[7]),
            "speed_knots": _meters_per_second_to_knots(state[9]),
            "heading": _heading(state[10]),
            "on_ground": bool(state[8]),
            "last_contact_age_seconds": age_seconds,
            "category_code": category_code,
            "category_label": AIRCRAFT_CATEGORY_LABELS.get(category_code, "Unknown"),
            "classification": classification,
            "classification_label": AIRCRAFT_CLASS_LABELS.get(classification, "Aircraft"),
            "provider": "OpenSky Network",
            "snapshot_time": _isoformat(fetched_at),
        }


class AISStreamClient:
    def __init__(self) -> None:
        self.api_key = config.AISSTREAM_API_KEY
        self.default_bbox = DEFAULT_BBOX
        self.max_age_seconds = max(60, config.LIVE_TRACK_VESSEL_MAX_AGE_SECONDS)
        self.max_results = max(10, config.LIVE_TRACK_MAX_RESULTS)
        self._lock = asyncio.Lock()
        self._task: asyncio.Task[None] | None = None
        self._connected = False
        self._last_error: str | None = None
        self._last_message_at: datetime | None = None
        self._vessels: dict[str, dict[str, Any]] = {}

    @property
    def configured(self) -> bool:
        return bool(self.api_key)

    async def start(self) -> None:
        if not self.configured or websockets is None or self._task:
            return
        self._task = asyncio.create_task(self._run_forever(), name="aisstream-client")

    async def stop(self) -> None:
        task = self._task
        self._task = None
        if task is None:
            return
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task

    async def get_snapshot(self, bbox: BoundingBox) -> tuple[list[dict[str, Any]], dict[str, Any]]:
        if not self.configured:
            return [], {
                "provider": "AISStream",
                "configured": False,
                "connected": False,
                "count": 0,
                "error": "Set AISSTREAM_API_KEY to enable live maritime tracks.",
                "last_message_at": None,
            }
        if websockets is None:
            return [], {
                "provider": "AISStream",
                "configured": True,
                "connected": False,
                "count": 0,
                "error": "Python package 'websockets' is not installed in the backend environment.",
                "last_message_at": None,
            }

        await self.start()
        cutoff = time.time() - self.max_age_seconds
        stale: list[str] = []
        items: list[dict[str, Any]] = []
        async with self._lock:
            for mmsi, vessel in self._vessels.items():
                if vessel.get("last_seen_ts", 0) < cutoff:
                    stale.append(mmsi)
                    continue
                if bbox.contains(vessel.get("lat"), vessel.get("lng")):
                    export = {key: value for key, value in vessel.items() if key != "last_seen_ts"}
                    items.append(export)
            for mmsi in stale:
                self._vessels.pop(mmsi, None)

        items.sort(
            key=lambda item: (
                {"naval": 5, "tanker": 4, "cargo": 3, "passenger": 2, "service": 1, "maritime": 0}.get(item.get("classification"), 0),
                item.get("speed_knots") or 0,
            ),
            reverse=True,
        )
        items = items[: self.max_results]
        return items, {
            "provider": "AISStream",
            "configured": True,
            "connected": self._connected,
            "count": len(items),
            "error": self._last_error,
            "last_message_at": _isoformat(self._last_message_at),
        }

    async def _run_forever(self) -> None:
        while True:
            try:
                async with websockets.connect(
                    AISSTREAM_URL,
                    ping_interval=20,
                    ping_timeout=20,
                    open_timeout=15,
                    close_timeout=5,
                    max_size=2_000_000,
                ) as websocket:
                    logger.info("AISStream connected")
                    self._connected = True
                    self._last_error = None
                    await websocket.send(json.dumps(self._subscription_payload()))
                    async for raw_message in websocket:
                        self._last_message_at = _utc_now()
                        await self._handle_message(raw_message)
            except asyncio.CancelledError:
                self._connected = False
                raise
            except Exception as exc:  # pragma: no cover - network failures depend on runtime environment.
                self._connected = False
                self._last_error = str(exc)
                logger.warning("AISStream connection dropped: %s", exc)
                await asyncio.sleep(5)
            finally:
                self._connected = False

    def _subscription_payload(self) -> dict[str, Any]:
        return {
            "APIKey": self.api_key,
            "BoundingBoxes": [
                [
                    [self.default_bbox.south, self.default_bbox.west],
                    [self.default_bbox.north, self.default_bbox.east],
                ]
            ],
            "FilterMessageTypes": AISSTREAM_FILTER_MESSAGE_TYPES,
        }

    async def _handle_message(self, raw_message: str) -> None:
        try:
            payload = json.loads(raw_message)
        except json.JSONDecodeError:
            return

        message_type = payload.get("MessageType")
        message_root = payload.get("Message") or {}
        message = message_root.get(message_type, message_root)
        metadata = payload.get("Metadata") or {}
        if not isinstance(message, dict):
            return

        mmsi = self._resolve_mmsi(message, metadata)
        if not mmsi:
            return

        lat = _coerce_float(self._first_present(message, metadata, "Latitude", "latitude"))
        lng = _coerce_float(self._first_present(message, metadata, "Longitude", "longitude"))
        speed_knots = _coerce_float(
            self._first_present(
                message,
                metadata,
                "Sog",
                "SpeedOverGround",
                "speed",
            )
        )
        heading = _heading(self._first_present(message, metadata, "TrueHeading", "Heading", "Cog", "CourseOverGround"))
        ship_type_code = _coerce_int(self._first_present(message, metadata, "Type", "ShipType", "ship_type"))
        name = self._first_present(message, metadata, "Name", "ShipName", "name")
        callsign = self._first_present(message, metadata, "CallSign", "Callsign", "callsign")
        destination = self._first_present(message, metadata, "Destination", "destination")
        nav_status = self._first_present(message, metadata, "NavigationalStatus", "nav_status")
        classification = self._classify_vessel(ship_type_code, name)

        async with self._lock:
            current = self._vessels.get(mmsi, {"mmsi": mmsi, "provider": "AISStream"})
            current.update(
                {
                    "id": mmsi,
                    "mmsi": mmsi,
                    "name": str(name).strip() if name else current.get("name") or f"MMSI {mmsi}",
                    "callsign": str(callsign).strip() if callsign else current.get("callsign"),
                    "destination": str(destination).strip() if destination else current.get("destination"),
                    "navigational_status": str(nav_status).strip() if nav_status else current.get("navigational_status"),
                    "ship_type_code": ship_type_code if ship_type_code is not None else current.get("ship_type_code"),
                    "ship_type_label": self._vessel_type_label(
                        ship_type_code if ship_type_code is not None else current.get("ship_type_code")
                    ),
                    "classification": classification,
                    "classification_label": VESSEL_CLASS_LABELS.get(classification, "Maritime"),
                    "lat": lat if lat is not None else current.get("lat"),
                    "lng": lng if lng is not None else current.get("lng"),
                    "speed_knots": round(speed_knots, 1) if speed_knots is not None else current.get("speed_knots"),
                    "heading": heading if heading is not None else current.get("heading"),
                    "last_seen": _isoformat(self._last_message_at),
                    "last_seen_ts": time.time(),
                }
            )
            self._vessels[mmsi] = current

    def _resolve_mmsi(self, message: dict[str, Any], metadata: dict[str, Any]) -> str | None:
        raw_value = self._first_present(message, metadata, "UserID", "MMSI", "mmsi")
        if raw_value is None:
            return None
        return str(raw_value).strip()

    def _classify_vessel(self, ship_type_code: int | None, name: Any) -> str:
        vessel_name = str(name).strip() if name else ""
        if ship_type_code == 35 or NAVAL_NAME_RE.match(vessel_name):
            return "naval"
        if ship_type_code is not None and 80 <= ship_type_code < 90:
            return "tanker"
        if ship_type_code is not None and 70 <= ship_type_code < 80:
            return "cargo"
        if ship_type_code is not None and 60 <= ship_type_code < 70:
            return "passenger"
        if ship_type_code is not None and 50 <= ship_type_code < 60:
            return "service"
        return "maritime"

    def _vessel_type_label(self, ship_type_code: int | None) -> str:
        if ship_type_code is None:
            return "Unknown"
        bucket = ship_type_code if ship_type_code in VESSEL_TYPE_LABELS else ship_type_code - (ship_type_code % 10)
        return VESSEL_TYPE_LABELS.get(bucket, f"Type {ship_type_code}")

    @staticmethod
    def _first_present(primary: dict[str, Any], secondary: dict[str, Any], *keys: str) -> Any:
        for key in keys:
            if key in primary and primary[key] not in (None, ""):
                return primary[key]
            if key in secondary and secondary[key] not in (None, ""):
                return secondary[key]
        return None


DEFAULT_BBOX = _parse_bbox(config.LIVE_TRACK_DEFAULT_BBOX)
OPENSKY_CLIENT = OpenSkyClient()
AISSTREAM_CLIENT = AISStreamClient()


async def start_live_traffic_services() -> None:
    await AISSTREAM_CLIENT.start()


async def stop_live_traffic_services() -> None:
    await AISSTREAM_CLIENT.stop()


async def get_live_traffic_snapshot(
    south: float | None = None,
    west: float | None = None,
    north: float | None = None,
    east: float | None = None,
) -> dict[str, Any]:
    bbox = resolve_bbox(south=south, west=west, north=north, east=east)
    flights_task = asyncio.to_thread(OPENSKY_CLIENT.fetch_snapshot, bbox)
    vessels_task = AISSTREAM_CLIENT.get_snapshot(bbox)
    (flights, flight_meta), (vessels, vessel_meta) = await asyncio.gather(flights_task, vessels_task)
    return {
        "bbox": bbox.to_dict(),
        "generated_at": _isoformat(_utc_now()),
        "flights": flights,
        "vessels": vessels,
        "status": {
            "flights": flight_meta,
            "vessels": vessel_meta,
        },
    }
