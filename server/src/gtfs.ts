import { createReadStream, existsSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { getRouteMeta } from './enrichment.js';
import type { Agency } from './types.js';

interface Stop { lat: number; lon: number; name: string; code: string; }
interface Trip { route_id: string; service_id: string; }

const stops = new Map<string, Stop>();
const trips = new Map<string, Trip>();
// per-route, the LONGEST stop sequence seen (best representative geometry)
const routeToStopIds = new Map<string, string[]>();
const stopToRoutes = new Map<string, Set<string>>();

function dataDir(): string {
  return join(dirname(fileURLToPath(import.meta.url)), '..', 'data');
}

async function readCsv(path: string, handle: (row: string[]) => void): Promise<void> {
  const stream = createReadStream(path, { encoding: 'utf8' });
  const rl = createInterface({ input: stream, crlfDelay: Infinity });
  let header = true;
  for await (const line of rl) {
    if (header) { header = false; continue; }
    if (!line) continue;
    handle(line.split(','));
  }
}

export async function loadGtfs(): Promise<void> {
  const t0 = Date.now();
  const dir = dataDir();

  // stops.txt: stop_code,stop_id,stop_lat,stop_lon,stop_name,zone_id
  await readCsv(join(dir, 'stops.txt'), row => {
    const [code, id, latS, lonS, name] = row;
    const lat = Number(latS), lon = Number(lonS);
    if (!id || !Number.isFinite(lat) || !Number.isFinite(lon)) return;
    stops.set(id, { lat, lon, name: name ?? '', code: code ?? '' });
  });

  // trips.txt: route_id,service_id,trip_id,shape_id
  await readCsv(join(dir, 'trips.txt'), row => {
    const [route_id, service_id, trip_id] = row;
    if (!trip_id) return;
    trips.set(trip_id, { route_id: route_id ?? '', service_id: service_id ?? '' });
  });

  // stop_times.txt: trip_id,arrival_time,departure_time,stop_id,stop_sequence
  // The OTD file is grouped by trip_id. Stream one trip at a time and keep
  // only the longest representative trip per route instead of retaining all
  // 4.5M stop_time rows in memory.
  const stopTimesPath = join(dir, 'stop_times.txt');
  if (!existsSync(stopTimesPath)) {
    console.warn('stop_times.txt missing; run server/scripts/fetch-gtfs.sh to download');
    finalize(t0);
    return;
  }
  const routeLongest = new Map<string, number>();
  const closedTrips = new Set<string>();
  let repeatedTripRows = 0;
  let currentTripId = '';
  let currentStopSeq: Array<[number, string]> = [];

  const flushTrip = () => {
    if (!currentTripId || currentStopSeq.length === 0) return;
    const trip = trips.get(currentTripId);
    if (trip?.route_id) {
      const cur = routeLongest.get(trip.route_id) ?? 0;
      if (currentStopSeq.length > cur) {
        routeLongest.set(trip.route_id, currentStopSeq.length);
        currentStopSeq.sort((a, b) => a[0] - b[0]);
        routeToStopIds.set(trip.route_id, currentStopSeq.map(s => s[1]));
      }
    }
    closedTrips.add(currentTripId);
  };

  await readCsv(stopTimesPath, row => {
    const trip_id = row[0];
    const stop_id = row[3];
    const seq = Number(row[4]);
    if (!trip_id || !stop_id || !Number.isFinite(seq)) return;
    if (trip_id !== currentTripId) {
      flushTrip();
      currentTripId = trip_id;
      currentStopSeq = [];
      if (closedTrips.has(trip_id)) repeatedTripRows++;
    }
    currentStopSeq.push([seq, stop_id]);
  });
  flushTrip();

  if (repeatedTripRows > 0) {
    console.warn(`stop_times.txt had ${repeatedTripRows} rows for non-contiguous trips; route geometry may be incomplete`);
  }

  // inverse index: per stop -> set of routes
  for (const [route_id, stopIds] of routeToStopIds) {
    for (const sid of stopIds) {
      let set = stopToRoutes.get(sid);
      if (!set) { set = new Set(); stopToRoutes.set(sid, set); }
      set.add(route_id);
    }
  }

  finalize(t0);
}

function finalize(t0: number): void {
  console.log(`gtfs ready in ${Date.now() - t0}ms: ${stops.size} stops, ${trips.size} trips, ${routeToStopIds.size} routes with geometry`);
}

export function getRoutePolyline(route_id: string): [number, number][] | null {
  const stopIds = routeToStopIds.get(route_id);
  if (!stopIds || stopIds.length < 2) return null;
  const coords: [number, number][] = [];
  for (const sid of stopIds) {
    const s = stops.get(sid);
    if (s) coords.push([s.lon, s.lat]);
  }
  return coords.length >= 2 ? coords : null;
}

export function getAllRoutePolylines(): Array<{
  route_id: string;
  agency: Agency | null;
  route_name?: string;
  coordinates: [number, number][];
}> {
  const out: Array<any> = [];
  for (const route_id of routeToStopIds.keys()) {
    const coords = getRoutePolyline(route_id);
    if (!coords) continue;
    const meta = getRouteMeta(route_id);
    out.push({
      route_id,
      agency: meta?.agency ?? null,
      route_name: meta?.route_short_name || meta?.route_long_name || undefined,
      coordinates: coords,
    });
  }
  return out;
}

export function getStop(stop_id: string): Stop | undefined {
  return stops.get(stop_id);
}

export function getAllStops(): Array<{
  stop_id: string;
  lat: number;
  lon: number;
  name: string;
  agency: 'DTC' | 'DIMTS' | 'mixed' | 'unmapped';
}> {
  const out: Array<any> = [];
  for (const [stop_id, s] of stops) {
    const routes = stopToRoutes.get(stop_id);
    let agency: 'DTC' | 'DIMTS' | 'mixed' | 'unmapped' = 'unmapped';
    if (routes) {
      let dtc = 0, dimts = 0;
      for (const r of routes) {
        const m = getRouteMeta(r);
        if (m?.agency === 'DTC') dtc++;
        else if (m?.agency === 'DIMTS') dimts++;
      }
      if (dtc > 0 && dimts > 0) agency = 'mixed';
      else if (dtc > 0) agency = 'DTC';
      else if (dimts > 0) agency = 'DIMTS';
    }
    out.push({ stop_id, lat: s.lat, lon: s.lon, name: s.name, agency });
  }
  return out;
}

export function getRoutesForStop(stop_id: string): Array<{
  route_id: string;
  route_name?: string;
  agency?: Agency;
}> {
  const routes = stopToRoutes.get(stop_id);
  if (!routes) return [];
  const out: Array<any> = [];
  for (const r of routes) {
    const m = getRouteMeta(r);
    out.push({
      route_id: r,
      route_name: m?.route_short_name || m?.route_long_name || undefined,
      agency: m?.agency,
    });
  }
  return out;
}
