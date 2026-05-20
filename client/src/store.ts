import type { Vehicle, Snapshot } from './types';

// keep the latest snapshot and a previous snapshot per vehicle for animation.
interface VState {
  v: Vehicle;
  // previous position to interpolate from
  fromLat: number;
  fromLon: number;
  fromBearing: number;
  // when current segment started (ms epoch)
  tStart: number;
  // when current segment should finish (ms epoch)
  tEnd: number;
}

const state = new Map<string, VState>();
let lastFeedTs = 0;

// per-vehicle ring buffer of recent pings (for trail rendering when followed)
const TRAIL_SIZE = 12; // ~6 minutes at 30s cadence
interface TrailPing { lat: number; lon: number; ts: number; }
const trails = new Map<string, TrailPing[]>();

export function getTrail(id: string): TrailPing[] {
  return trails.get(id) ?? [];
}

export function ingest(snap: Snapshot, segmentMs: number): void {
  const seen = new Set<string>();
  const now = performance.timeOrigin + performance.now();
  for (const v of snap.vehicles) {
    seen.add(v.id);
    // grow per-vehicle trail
    let tr = trails.get(v.id);
    if (!tr) { tr = []; trails.set(v.id, tr); }
    tr.push({ lat: v.lat, lon: v.lon, ts: v.last_ping_ts });
    if (tr.length > TRAIL_SIZE) tr.shift();
    const prior = state.get(v.id);
    if (!prior) {
      state.set(v.id, {
        v,
        fromLat: v.lat,
        fromLon: v.lon,
        fromBearing: v.bearing_deg,
        tStart: now,
        tEnd: now + segmentMs,
      });
    } else {
      // continue from where we ARE right now, not from prior.to
      const cur = interpAt(prior, now);
      state.set(v.id, {
        v,
        fromLat: cur.lat,
        fromLon: cur.lon,
        fromBearing: cur.bearing,
        tStart: now,
        tEnd: now + segmentMs,
      });
    }
  }
  // drop vehicles not in this snapshot AND aged out client-side (server already
  // ghosts up to 5min). Client side we trust the server's set.
  for (const id of state.keys()) {
    if (!seen.has(id)) { state.delete(id); trails.delete(id); }
  }
  lastFeedTs = snap.feed_ts;
}

function interpAt(s: VState, now: number): { lat: number; lon: number; bearing: number } {
  const dur = Math.max(1, s.tEnd - s.tStart);
  const t = Math.max(0, Math.min(1, (now - s.tStart) / dur));
  return {
    lat: s.fromLat + (s.v.lat - s.fromLat) * t,
    lon: s.fromLon + (s.v.lon - s.fromLon) * t,
    bearing: s.v.bearing_deg,
  };
}

export function snapshotForRender(now: number): Array<{
  id: string; lat: number; lon: number; bearing: number; v: Vehicle;
}> {
  const out: Array<{ id: string; lat: number; lon: number; bearing: number; v: Vehicle }> = [];
  for (const [id, s] of state) {
    const p = interpAt(s, now);
    out.push({ id, lat: p.lat, lon: p.lon, bearing: p.bearing, v: s.v });
  }
  return out;
}

// for the followed bus we may want a finer-grained query.
export function getInterpolated(id: string, now: number): { lat: number; lon: number; bearing: number } | null {
  const s = state.get(id);
  if (!s) return null;
  return interpAt(s, now);
}

export function getVehicle(id: string): Vehicle | undefined {
  return state.get(id)?.v;
}

export function getLastFeedTs(): number {
  return lastFeedTs;
}

export function getAll(): Vehicle[] {
  const arr: Vehicle[] = [];
  for (const s of state.values()) arr.push(s.v);
  return arr;
}
