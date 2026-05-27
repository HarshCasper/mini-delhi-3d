// 10559 glowing 3D pylons at stop locations. Only rendered when zoom >= 14.

import { ColumnLayer } from '@deck.gl/layers';
import { fetchStops, type StopRecord } from './api';
import { COLOR } from './config';

let stops: StopRecord[] = [];
let loaded = false;
let zoomEnabled = false;

const MIXED: [number, number, number] = [200, 165, 130];
const UNMAPPED: [number, number, number] = [150, 168, 188];

function colorFor(s: StopRecord): [number, number, number] {
  if (s.agency === 'DTC') return COLOR.DTC;
  if (s.agency === 'DIMTS') return COLOR.DIMTS;
  if (s.agency === 'mixed') return MIXED;
  return UNMAPPED;
}

export async function loadStops(): Promise<void> {
  if (loaded) return;
  const { stops: ss } = await fetchStops();
  stops = ss;
  loaded = true;
  console.log(`stops layer: ${stops.length} pylons loaded`);
}

export function setZoom(z: number): void {
  zoomEnabled = z >= 14;
}

export function buildStopsLayer(): any[] {
  if (!zoomEnabled || !stops.length) return [];
  return [
    new ColumnLayer<StopRecord>({
      id: 'stops',
      data: stops,
      diskResolution: 12,
      radius: 6,
      extruded: true,
      getPosition: (d: any) => [d.lon, d.lat, 0],
      getElevation: 8,
      getFillColor: (d: any) => {
        const c = colorFor(d);
        return [c[0], c[1], c[2], 220];
      },
      getLineColor: [255, 255, 255, 60],
      pickable: true,
      parameters: { depthTest: true },
    }),
  ];
}
