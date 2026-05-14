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

const cache = new Map<string, SnapResult>();
const MAX_CACHE = 5000;

export async function snap(
  token: string,
  lat1: number, lon1: number,
  lat2: number, lon2: number,
): Promise<SnapResult | null> {
  if (haversineKm(lat1, lon1, lat2, lon2) < 0.08) return null;
  const k = key(lat1, lon1, lat2, lon2);
  const hit = cache.get(k);
  if (hit) return hit;
  const url = `${MAPBOX_URL}/${lon1},${lat1};${lon2},${lat2}?geometries=geojson&overview=full&access_token=${token}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data: any = await res.json();
  const geom = data.routes?.[0]?.geometry;
  if (!geom) return null;
  const out: SnapResult = { geometry: geom };
  if (cache.size > MAX_CACHE) cache.clear();
  cache.set(k, out);
  return out;
}
