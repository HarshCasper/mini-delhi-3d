// fetches a road-snapped polyline for each new segment of the followed bus.
// stores the most recent polyline so trail can render it.

import { fetchSnap } from './api';
import { getFollowedId } from './follow';
import { getTrail } from './store';

let lastSnap: { path: [number, number][]; for: string } | null = null;
let lastFetched: { for: string; ts: number } | null = null;
let inFlight = false;

// when the followed bus changes, drop the prior snap so the trail doesn't flash old geometry
function resetIfFollowChanged(id: string | null): void {
  if (id && lastSnap?.for !== id) lastSnap = null;
  if (id && lastFetched?.for !== id) lastFetched = null;
}

export function getSnappedPath(): [number, number][] | null {
  const id = getFollowedId();
  if (!id || !lastSnap || lastSnap.for !== id) return null;
  return lastSnap.path;
}

export async function tick(): Promise<void> {
  const id = getFollowedId();
  if (!id) { lastSnap = null; lastFetched = null; return; }
  resetIfFollowChanged(id);
  const trail = getTrail(id);
  if (trail.length < 2) return;
  const last = trail[trail.length - 1];
  if (lastFetched?.for === id && lastFetched.ts === last.ts) return;
  if (inFlight) return;
  // debounce — don't snap if the last ping is < 1s old, we'll likely get a fresher one
  const now = Math.floor(Date.now() / 1000);
  if (now - last.ts < 1) return;
  const prev = trail[trail.length - 2];
  inFlight = true;
  try {
    const result = await fetchSnap([prev.lat, prev.lon], [last.lat, last.lon]);
    if (result) {
      // mapbox geojson is [lon, lat]; we keep that ordering for deck.gl.
      const coords = result.geometry.coordinates;
      lastSnap = { path: coords, for: id };
    }
    lastFetched = { for: id, ts: last.ts };
  } catch {
    // ignore — trail falls back to raw points
  } finally {
    inFlight = false;
  }
}
