import { MapboxOverlay } from '@deck.gl/mapbox';
import { SimpleMeshLayer } from '@deck.gl/mesh-layers';
import { LineLayer, ScatterplotLayer } from '@deck.gl/layers';
import type mapboxgl from 'mapbox-gl';
import { CFG, COLOR } from './config';
import { busBox } from './mesh';
import { snapshotForRender } from './store';
import { staleFactor } from './freshness';
import { isIntroPlaying } from './intro';
import { visibility as filterVisibility } from './filter-bar';
import { getFollowedId } from './follow';
import { buildRouteLayers } from './routes-layer';
import { buildStopsLayer } from './stops-layer';
import { buildAqiLayers } from './aqi-layer';
import { buildEmissionsLayers } from './emissions-layer';
import type { Vehicle } from './types';

interface Datum { id: string; lat: number; lon: number; bearing: number; v: Vehicle; }

let introFade = 0; // 0..1
const FADE_MS = 1000;
let fadeStart = 0;

function fadeAlpha(): number {
  if (!isIntroPlaying()) {
    if (!fadeStart) fadeStart = performance.now();
    introFade = Math.min(1, (performance.now() - fadeStart) / FADE_MS);
  }
  return introFade;
}

function colorFor(v: Vehicle, emphasis = 1): [number, number, number, number] {
  const c = v.agency ? COLOR[v.agency] : COLOR.Unknown;
  const baseFresh = v.agency ? 245 : 165;
  const sf = staleFactor(v.last_ping_ts); // 0 fresh .. 1 ghost
  const alpha = Math.min(255, Math.round(baseFresh * emphasis * (1 - 0.7 * sf) * fadeAlpha()));
  const mix = (channel: number) => Math.round(channel * (1 - 0.5 * sf) + 80 * 0.5 * sf);
  return [mix(c[0]), mix(c[1]), mix(c[2]), alpha];
}

function tailPosition(d: Datum): [number, number, number] {
  const meters = Math.min(110, 35 + d.v.speed_kmh * 2.2);
  const rad = ((d.bearing + 180) * Math.PI) / 180;
  const latMeters = 111_320;
  const lonMeters = 111_320 * Math.cos((d.lat * Math.PI) / 180);
  return [
    d.lon + (Math.sin(rad) * meters) / lonMeters,
    d.lat + (Math.cos(rad) * meters) / latMeters,
    CFG.busZOffsetM,
  ];
}

let overlay: MapboxOverlay | null = null;

export function getOverlay(): MapboxOverlay | null {
  return overlay;
}

export function installLayer(map: mapboxgl.Map): void {
  const mesh = busBox(CFG.busLengthM, CFG.busWidthM, CFG.busHeightM);
  overlay = new MapboxOverlay({
    interleaved: true,
    layers: [],
  });
  map.addControl(overlay as unknown as mapboxgl.IControl);

  let lastRender = 0;
  const render = (ts: number) => {
    // throttle to ~60fps cap
    if (ts - lastRender < 14) {
      requestAnimationFrame(render);
      return;
    }
    lastRender = ts;
    const now = performance.timeOrigin + performance.now();
    const all: Datum[] = snapshotForRender(now);
    const data = all
      .map(d => ({ ...d, emphasis: filterVisibility(d.v) }))
      .filter(d => d.emphasis > 0);
    const moving = data.filter(d => staleFactor(d.v.last_ping_ts) === 0 && d.v.speed_kmh > 1 && d.emphasis >= 1);
    const followedId = getFollowedId();
    const routeLayers = buildRouteLayers(now);
    const stopsLayer = buildStopsLayer();
    const aqiLayers = buildAqiLayers();
    const emissionsLayers = buildEmissionsLayers();
    overlay!.setProps({
      layers: [
        // aqi heatmap at bottom, then routes, stops, emissions, buses on top
        ...aqiLayers,
        ...routeLayers,
        ...stopsLayer,
        ...emissionsLayers,
        new LineLayer<any>({
          id: 'bus-motion-streaks',
          data: moving,
          getSourcePosition: d => tailPosition(d),
          getTargetPosition: d => [d.lon, d.lat, CFG.busZOffsetM],
          getColor: d => colorFor(d.v, 0.55),
          getWidth: d => (d.id === followedId ? 5 : 2),
          widthUnits: 'pixels',
          pickable: false,
          updateTriggers: {
            getSourcePosition: now,
            getTargetPosition: now,
            getColor: now,
            getWidth: followedId,
          },
        }),
        // soft glow disc beneath each bus — gives weight on dark map and widens click target
        new ScatterplotLayer<any>({
          id: 'bus-halos',
          data,
          getPosition: d => [d.lon, d.lat, 1],
          getRadius: d => (d.id === followedId ? 46 : d.v.speed_kmh > 1 ? 25 : 18),
          radiusUnits: 'meters',
          getFillColor: d => {
            const c = d.v.agency ? COLOR[d.v.agency] : COLOR.Unknown;
            const sf = staleFactor(d.v.last_ping_ts);
            const a = Math.round((d.id === followedId ? 78 : 48) * d.emphasis * (1 - sf) * fadeAlpha());
            return [c[0], c[1], c[2], a];
          },
          pickable: true,
          updateTriggers: { getRadius: followedId, getFillColor: now },
        }),
        new SimpleMeshLayer<any>({
          id: 'buses',
          data,
          mesh: mesh as any,
          getPosition: d => [d.lon, d.lat, CFG.busZOffsetM],
          getOrientation: d => [0, -d.bearing, 0],
          getColor: d => colorFor(d.v, d.id === followedId ? Math.max(1.25, d.emphasis) : d.emphasis),
          getScale: d => {
            const sf = staleFactor(d.v.last_ping_ts);
            const base = 1 - sf * (1 - CFG.ghostScale);
            const boost = d.id === followedId ? 1.25 : 1;
            return [base * boost, base * boost, base * boost];
          },
          sizeScale: 1,
          pickable: true,
          updateTriggers: {
            getPosition: now,
            getOrientation: now,
            getColor: now,
            getScale: followedId,
          },
        }),
        ...extraLayers,
      ],
    });
    requestAnimationFrame(render);
  };
  requestAnimationFrame(render);
}

let extraLayers: any[] = [];
export function setExtraLayers(layers: any[]): void {
  extraLayers = layers;
}
export function getExtraLayers(): any[] {
  return extraLayers;
}
