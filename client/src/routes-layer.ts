// network skeleton: ~2400 polylines colored by agency with per-route hue micro-variation,
// always visible at ~30% opacity. Also emits a "pulse" sub-layer that travels along each line.

import { PathLayer } from '@deck.gl/layers';
import { fetchRoutes, type RouteGeometry } from './api';
import { COLOR } from './config';

let routes: RouteGeometry[] = [];
let processedRoutes: ProcessedRoute[] = [];
let loaded = false;
let lastPulseTick = -1;
let cachedPulseData: PulseDatum[] = [];

interface ProcessedRoute extends RouteGeometry {
  color: [number, number, number];
  phase: number;
  cum: number[];
  total: number;
}

interface PulseDatum {
  route: ProcessedRoute;
  path: [number, number][];
}

// rotate base agency color by a small per-route hue delta so neighboring routes are distinguishable.
function hueShift(rgb: [number, number, number], deltaDeg: number): [number, number, number] {
  // simple HSL roundtrip
  const r = rgb[0] / 255, g = rgb[1] / 255, b = rgb[2] / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
    else if (max === g) h = ((b - r) / d + 2);
    else h = ((r - g) / d + 4);
    h *= 60;
  }
  h = (h + deltaDeg + 360) % 360;
  // back to rgb
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const conv = (t: number) => {
    t /= 360;
    if (t < 0) t += 1; if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [Math.round(conv(h + 120) * 255), Math.round(conv(h) * 255), Math.round(conv(h - 120) * 255)];
}

function routeColor(r: RouteGeometry): [number, number, number] {
  const base = r.agency ? COLOR[r.agency] : COLOR.Unknown;
  // hash route_id for a stable delta in [-15, +15]
  let h = 0;
  for (let i = 0; i < r.route_id.length; i++) h = (h * 31 + r.route_id.charCodeAt(i)) | 0;
  const delta = (h % 31) - 15;
  return hueShift(base, delta);
}

export async function loadRoutes(): Promise<void> {
  if (loaded) return;
  const { routes: rs } = await fetchRoutes();
  routes = rs;
  processedRoutes = routes.map(processRoute);
  loaded = true;
  console.log(`routes layer: ${routes.length} polylines loaded`);
}

export function buildRouteLayers(now: number): any[] {
  if (!processedRoutes.length) return [];
  // base ambient line layer
  const base = new PathLayer<ProcessedRoute>({
    id: 'route-skeleton',
    data: processedRoutes,
    getPath: (d: any) => d.coordinates,
    getColor: (d: any) => {
      const c = d.color;
      return [c[0], c[1], c[2], 55];
    },
    getWidth: 1.4,
    widthUnits: 'pixels',
    capRounded: true,
    jointRounded: true,
    parameters: { depthTest: false },
  });

  // pulse sub-layer: a brighter overlay that traces a sliding window along each path.
  // we encode time-of-pulse by mapping each route into a deck.gl PathLayer that draws only
  // a sub-segment between t0 and t1. Implemented by slicing coordinates per frame.
  const PULSE_PERIOD = 8000;
  const PULSE_LEN = 0.12; // fraction of the route covered by the pulse head
  const pulseTick = Math.floor(now / 80);
  if (pulseTick !== lastPulseTick) {
    lastPulseTick = pulseTick;
    cachedPulseData = processedRoutes.map(route => {
      const t = ((now / PULSE_PERIOD) + route.phase) % 1;
      const start = Math.max(0, t - PULSE_LEN);
      const end = t;
      return { route, path: slicePolyline(route, start, end) };
    });
  }

  const pulse = new PathLayer<PulseDatum>({
    id: 'route-pulses',
    data: cachedPulseData,
    getPath: (d: any) => d.path,
    getColor: (d: any) => {
      const c = d.route.color;
      return [Math.min(255, c[0] + 50), Math.min(255, c[1] + 50), Math.min(255, c[2] + 50), 180];
    },
    getWidth: 2.4,
    widthUnits: 'pixels',
    capRounded: true,
    jointRounded: true,
    parameters: { depthTest: false },
    updateTriggers: { getPath: pulseTick },
  });

  return [base, pulse];
}

// slice a polyline by normalized [start..end] fractions of total length
function processRoute(route: RouteGeometry): ProcessedRoute {
  let total = 0;
  const cum: number[] = [0];
  for (let i = 1; i < route.coordinates.length; i++) {
    const dx = route.coordinates[i][0] - route.coordinates[i - 1][0];
    const dy = route.coordinates[i][1] - route.coordinates[i - 1][1];
    total += Math.hypot(dx, dy);
    cum.push(total);
  }
  let h = 0;
  for (let i = 0; i < route.route_id.length; i++) h = (h * 31 + route.route_id.charCodeAt(i)) | 0;
  return {
    ...route,
    color: routeColor(route),
    phase: (Math.abs(h) % 1000) / 1000,
    cum,
    total,
  };
}

function slicePolyline(route: ProcessedRoute, start: number, end: number): [number, number][] {
  const coords = route.coordinates;
  if (coords.length < 2 || end <= start) return [coords[0], coords[0]];
  if (route.total === 0) return [coords[0], coords[0]];
  const startD = start * route.total;
  const endD = end * route.total;
  const out: [number, number][] = [];
  // find or interpolate the start point
  out.push(pointAt(coords, route.cum, startD));
  for (let i = 1; i < route.cum.length; i++) {
    if (route.cum[i] > startD && route.cum[i] < endD) out.push(coords[i]);
  }
  out.push(pointAt(coords, route.cum, endD));
  return out;
}

function pointAt(coords: [number, number][], cum: number[], d: number): [number, number] {
  for (let i = 1; i < cum.length; i++) {
    if (cum[i] >= d) {
      const segStart = cum[i - 1];
      const segLen = cum[i] - segStart;
      const t = segLen > 0 ? (d - segStart) / segLen : 0;
      const a = coords[i - 1], b = coords[i];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
  }
  return coords[coords.length - 1];
}
