import type { Vehicle } from './types.js';

// rough delhi ncr bbox (lat_min, lat_max, lon_min, lon_max)
const BBOX = { latMin: 28.30, latMax: 28.95, lonMin: 76.70, lonMax: 77.50 };

export function withinDelhi(v: Vehicle): boolean {
  return v.lat >= BBOX.latMin && v.lat <= BBOX.latMax
      && v.lon >= BBOX.lonMin && v.lon <= BBOX.lonMax;
}

// haversine distance in km
export function haversineKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const s = Math.sin(dLat / 2) ** 2
          + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

const MAX_KMPH = 300;

export function isPlausibleStep(
  prevLat: number, prevLon: number, prevTs: number,
  lat: number, lon: number, ts: number,
): boolean {
  const dSec = Math.max(1, ts - prevTs);
  const km = haversineKm(prevLat, prevLon, lat, lon);
  const kmph = (km / dSec) * 3600;
  return kmph <= MAX_KMPH;
}
