import type { Snapshot } from './types';

export async function fetchVehicles(): Promise<Snapshot> {
  const res = await fetch('/vehicles');
  if (!res.ok) throw new Error(`vehicles ${res.status}`);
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
