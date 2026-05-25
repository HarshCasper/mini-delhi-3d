import { MapboxOverlay } from '@deck.gl/mapbox';
import { SimpleMeshLayer } from '@deck.gl/mesh-layers';
import type mapboxgl from 'mapbox-gl';
import { CFG, COLOR } from './config';
import { busBox } from './mesh';
import { snapshotForRender } from './store';
import { staleFactor } from './freshness';
import { isIntroPlaying } from './intro';
import { passes as passesFilter } from './filter-bar';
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

function colorFor(v: Vehicle): [number, number, number, number] {
  const c = v.agency ? COLOR[v.agency] : COLOR.Unknown;
  const baseFresh = v.agency ? 235 : 180;
  const sf = staleFactor(v.last_ping_ts); // 0 fresh .. 1 ghost
  const alpha = Math.round(baseFresh * (1 - 0.7 * sf) * fadeAlpha());
  const mix = (channel: number) => Math.round(channel * (1 - 0.5 * sf) + 80 * 0.5 * sf);
  return [mix(c[0]), mix(c[1]), mix(c[2]), alpha];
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
    // throttle to ~60fps (browsers usually cap this anyway)
    if (ts - lastRender < 16) {
      requestAnimationFrame(render);
      return;
    }
    lastRender = ts;
    const now = performance.timeOrigin + performance.now();
    const all: Datum[] = snapshotForRender(now);
    const data = all.filter(d => passesFilter(d.v));
    overlay!.setProps({
      layers: [
        ...extraLayers,
        new SimpleMeshLayer<Datum>({
          id: 'buses',
          data,
          mesh: mesh as any,
          getPosition: d => [d.lon, d.lat, CFG.busZOffsetM],
          // orientation is [pitchX, yawY, rollZ] in deck.gl mesh layer.
          // bearing 0 = north; we negate yaw because deck.gl y-yaw is ccw from east.
          getOrientation: d => [0, -d.bearing, 90],
          getColor: d => colorFor(d.v),
          getScale: d => {
            const sf = staleFactor(d.v.last_ping_ts);
            const s = 1 - sf * (1 - CFG.ghostScale);
            return [s, s, s];
          },
          sizeScale: 1,
          pickable: true,
          updateTriggers: {
            getPosition: now,
            getOrientation: now,
            getColor: now,
          },
        }),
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
