import type { Snapshot, Agency } from './types';

export async function fetchVehicles(): Promise<Snapshot> {
  const res = await fetch('/vehicles');
  if (!res.ok) throw new Error(`vehicles ${res.status}`);
  return res.json();
}

export interface RouteGeometry {
  route_id: string;
  agency: Agency | null;
  route_name?: string;
  coordinates: [number, number][];
}

export async function fetchRoutes(): Promise<{ routes: RouteGeometry[] }> {
  const res = await fetch('/routes');
  if (!res.ok) throw new Error(`routes ${res.status}`);
  return res.json();
}

export interface StopRecord {
  stop_id: string;
  lat: number;
  lon: number;
  name: string;
  agency: 'DTC' | 'DIMTS' | 'mixed' | 'unmapped';
}

export async function fetchStops(): Promise<{ stops: StopRecord[] }> {
  const res = await fetch('/stops');
  if (!res.ok) throw new Error(`stops ${res.status}`);
  return res.json();
}

export interface StopDetail {
  stop_id: string;
  name: string;
  lat: number;
  lon: number;
  routes: Array<{ route_id: string; route_name?: string; agency?: Agency }>;
}

export async function fetchStopDetail(stop_id: string): Promise<StopDetail | null> {
  const res = await fetch(`/stops/${encodeURIComponent(stop_id)}`);
  if (!res.ok) return null;
  return res.json();
}

export interface AqiStation {
  lat: number; lon: number; name: string;
  pm25: number; pm10: number; aqi: number;
  category: string; category_color: string; ts: number;
}

export interface AqiPayload {
  stations: AqiStation[];
  city_avg_aqi: number;
  city_avg_category: string;
  city_avg_color: string;
  last_updated: number;
  loading?: boolean;
}

export async function fetchAqi(): Promise<AqiPayload> {
  const res = await fetch('/aqi');
  if (!res.ok) throw new Error(`aqi ${res.status}`);
  return res.json();
}

export interface SnapResult {
  geometry: { type: 'LineString'; coordinates: [number, number][] };
}

export async function fetchSnap(
  from: [number, number],
  to: [number, number],
): Promise<SnapResult | null> {
  const url = `/snap?from=${from[0]},${from[1]}&to=${to[0]},${to[1]}`;
  const res = await fetch(url);
  if (res.status === 204) return null;
  if (!res.ok) return null;
  return res.json();
}
