import type { Vehicle } from './types.js';

// rough delhi ncr bbox (lat_min, lat_max, lon_min, lon_max)
const BBOX = { latMin: 28.30, latMax: 28.95, lonMin: 76.70, lonMax: 77.50 };

export function withinDelhi(v: Vehicle): boolean {
  return v.lat >= BBOX.latMin && v.lat <= BBOX.latMax
      && v.lon >= BBOX.lonMin && v.lon <= BBOX.lonMax;
}
