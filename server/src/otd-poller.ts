import GtfsRealtimeBindings from 'gtfs-realtime-bindings';
import type { Vehicle, Snapshot } from './types.js';
export type { Vehicle };
import { withinDelhi, isPlausibleStep, haversineKm } from './data-quality.js';
import { pushPing, getBearing, getLastPing } from './bearing.js';
import { getRouteMeta } from './enrichment.js';

const OTD_URL = 'https://otd.delhi.gov.in/api/realtime/VehiclePositions.pb';
const MAX_DERIVED_SPEED_KMPH = 65;

let latest: Snapshot = { feed_ts: 0, vehicles: [] };

// keep vehicles seen recently as ghosts (5min retention)
const GHOST_RETENTION_SEC = 300;
const ghosts = new Map<string, Vehicle>();

export function getSnapshot(): Snapshot {
  return latest;
}

function normalizedSpeedKmh(feedSpeedMps: number | null | undefined, prev: ReturnType<typeof getLastPing>, lat: number, lon: number, ts: number): number {
  const feedSpeedKmh = Number(feedSpeedMps ?? 0) * 3.6;
  if (feedSpeedKmh > 0.5) return Math.min(feedSpeedKmh, MAX_DERIVED_SPEED_KMPH);
  if (!prev || ts <= prev.ts) return 0;
  const dtSec = ts - prev.ts;
  const km = haversineKm(prev.lat, prev.lon, lat, lon);
  const derived = (km / dtSec) * 3600;
  if (derived < 0.8) return 0;
  return Math.min(derived, MAX_DERIVED_SPEED_KMPH);
}

export async function pollOnce(key: string): Promise<void> {
  const res = await fetch(`${OTD_URL}?key=${encodeURIComponent(key)}`);
  if (!res.ok) throw new Error(`otd ${res.status}`);
  const ab = await res.arrayBuffer();
  if (ab.byteLength === 0) throw new Error('otd empty response');
  const buf = new Uint8Array(ab);
  const feed = GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(buf);
  const feed_ts = Number(feed.header?.timestamp ?? 0);
  const vehicles: Vehicle[] = [];
  for (const e of feed.entity ?? []) {
    const v = e.vehicle;
    if (!v?.position) continue;
    const lat = v.position.latitude;
    const lon = v.position.longitude;
    if (typeof lat !== 'number' || typeof lon !== 'number') continue;
    const id = e.id ?? v.vehicle?.id ?? '';
    const ts = Number(v.timestamp ?? feed_ts);
    const prev = getLastPing(id);
    if (prev && !isPlausibleStep(prev.lat, prev.lon, prev.ts, lat, lon, ts)) continue;
    const speed_kmh = normalizedSpeedKmh(v.position.speed as number | undefined, prev, lat, lon, ts);
    pushPing(id, lat, lon, ts);
    const route_id = v.trip?.routeId ?? '';
    const meta = route_id ? getRouteMeta(route_id) : undefined;
    vehicles.push({
      id,
      route_id,
      route_name: meta?.route_short_name || meta?.route_long_name || undefined,
      agency: meta?.agency,
      lat,
      lon,
      speed_kmh,
      bearing_deg: getBearing(id),
      last_ping_ts: ts,
      stale: false,
    });
  }
  const filtered = vehicles.filter(withinDelhi);
  const nowSec = Math.floor(Date.now() / 1000);
  for (const v of filtered) {
    v.stale = nowSec - v.last_ping_ts > 60;
    ghosts.set(v.id, v);
  }
  // merge in still-recent ghosts not in this snapshot
  const seen = new Set(filtered.map(v => v.id));
  for (const [id, g] of ghosts) {
    const age = nowSec - g.last_ping_ts;
    if (age > GHOST_RETENTION_SEC) { ghosts.delete(id); continue; }
    if (!seen.has(id)) {
      filtered.push({ ...g, stale: true });
    }
  }
  latest = { feed_ts, vehicles: filtered };
}

export function startPolling(key: string, intervalMs: number): void {
  const tick = async () => {
    const t0 = Date.now();
    try {
      await pollOnce(key);
      console.log(`otd poll ok in ${Date.now() - t0}ms; ${latest.vehicles.length} vehicles`);
    } catch (err) {
      console.error('otd poll failed', err);
    }
  };
  void tick();
  setInterval(tick, intervalMs);
}
