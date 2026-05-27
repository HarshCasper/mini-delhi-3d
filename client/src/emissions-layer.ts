// gray exhaust wisps behind moving buses. only rendered when Air toggle is on.
// length scales with speed: longer plume = faster diesel = more particulate.

import { PathLayer } from '@deck.gl/layers';
import { CFG } from './config';
import { snapshotForRender } from './store';
import { staleFactor } from './freshness';
import { isAirOn } from './aqi-layer';
import { passes as passesFilter } from './filter-bar';

interface Datum {
  id: string; lat: number; lon: number; bearing: number; v: any;
}

// step a polyline backward from (lat,lon) along the negation of bearing for `meters`,
// in two segments so the wisp tapers visually via PathLayer width.
function backTrail(lat: number, lon: number, bearingDeg: number, meters: number): [number, number, number][] {
  const rad = ((bearingDeg + 180) * Math.PI) / 180;
  const latM = 111_320;
  const lonM = 111_320 * Math.cos((lat * Math.PI) / 180);
  const dLat = (Math.cos(rad) * meters) / latM;
  const dLon = (Math.sin(rad) * meters) / lonM;
  return [
    [lon, lat, CFG.busZOffsetM * 0.6],
    [lon + dLon * 0.5, lat + dLat * 0.5, CFG.busZOffsetM * 0.5],
    [lon + dLon, lat + dLat, CFG.busZOffsetM * 0.35],
  ];
}

export function buildEmissionsLayers(): any[] {
  if (!isAirOn()) return [];
  const now = performance.timeOrigin + performance.now();
  const all = snapshotForRender(now) as unknown as Datum[];
  const moving = all.filter(d =>
    passesFilter(d.v) &&
    staleFactor(d.v.last_ping_ts) === 0 &&
    d.v.speed_kmh > 6
  );
  if (!moving.length) return [];
  return [
    new PathLayer<Datum>({
      id: 'bus-emissions',
      data: moving,
      getPath: d => backTrail(d.lat, d.lon, d.bearing, Math.min(160, 40 + d.v.speed_kmh * 3.2)),
      getColor: [180, 180, 180, 90],
      getWidth: 2,
      widthUnits: 'pixels',
      capRounded: true,
      jointRounded: true,
      parameters: { depthTest: false },
      pickable: false,
    }),
  ];
}
