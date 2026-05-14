// proxy to mapbox directions for the followed bus only.
// straight-line A->B should be skipped if distance is tiny.

import { haversineKm } from './data-quality.js';

interface SnapResult { geometry: { type: 'LineString'; coordinates: [number, number][] }; }

const MAPBOX_URL = 'https://api.mapbox.com/directions/v5/mapbox/driving';

// 10m grid rounding for cache key (~5 decimals lat/lon)
function key(lat1: number, lon1: number, lat2: number, lon2: number): string {
  const r = (n: number) => n.toFixed(5);
  return `${r(lat1)},${r(lon1)}->${r(lat2)},${r(lon2)}`;
}

// simple LRU: when at cap, drop oldest entry (Map iteration order = insertion)
const cache = new Map<string, SnapResult>();
const MAX_CACHE = 5000;

function lruSet(k: string, v: SnapResult): void {
  if (cache.has(k)) cache.delete(k);
  cache.set(k, v);
  if (cache.size > MAX_CACHE) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
}

function lruGet(k: string): SnapResult | undefined {
  const v = cache.get(k);
  if (v) { cache.delete(k); cache.set(k, v); }
  return v;
}

export async function snap(
  token: string,
  lat1: number, lon1: number,
  lat2: number, lon2: number,
): Promise<SnapResult | null> {
  if (haversineKm(lat1, lon1, lat2, lon2) < 0.08) return null;
  const k = key(lat1, lon1, lat2, lon2);
  const hit = lruGet(k);
  if (hit) return hit;
  const url = `${MAPBOX_URL}/${lon1},${lat1};${lon2},${lat2}?geometries=geojson&overview=full&access_token=${token}`;
  const res = await fetch(url);
  if (res.status === 429) {
    // backoff once then give up; the followed bus will straight-line
    await new Promise(r => setTimeout(r, 500));
    return null;
  }
  if (!res.ok) return null;
  const data: any = await res.json();
  const geom = data.routes?.[0]?.geometry;
  if (!geom) return null;
  const out: SnapResult = { geometry: geom };
  lruSet(k, out);
  return out;
}
