import { MapboxOverlay } from '@deck.gl/mapbox';
import { SimpleMeshLayer } from '@deck.gl/mesh-layers';
import type mapboxgl from 'mapbox-gl';
import { CFG, COLOR } from './config';
import { busBox } from './mesh';
import { snapshotForRender } from './store';
import type { Vehicle } from './types';

interface Datum { id: string; lat: number; lon: number; bearing: number; v: Vehicle; }

function colorFor(v: Vehicle): [number, number, number, number] {
  const c = v.agency ? COLOR[v.agency] : COLOR.Unknown;
  // unknown routes recede a bit even when fresh
  const fresh = v.agency ? 235 : 180;
  const alpha = v.stale ? 100 : fresh;
  return [c[0], c[1], c[2], alpha];
}

let overlay: MapboxOverlay | null = null;

export function installLayer(map: mapboxgl.Map): void {
  const mesh = busBox(CFG.busLengthM, CFG.busWidthM, CFG.busHeightM);
  overlay = new MapboxOverlay({
    interleaved: true,
    layers: [],
  });
  map.addControl(overlay as unknown as mapboxgl.IControl);

  const render = () => {
    const now = performance.timeOrigin + performance.now();
    const data: Datum[] = snapshotForRender(now);
    overlay!.setProps({
      layers: [
        new SimpleMeshLayer<Datum>({
          id: 'buses',
          data,
          mesh: mesh as any,
          getPosition: d => [d.lon, d.lat, CFG.busZOffsetM],
          // orientation is [pitchX, yawY, rollZ] in deck.gl mesh layer.
          // bearing 0 = north; we negate yaw because deck.gl y-yaw is ccw from east.
          getOrientation: d => [0, -d.bearing, 90],
          getColor: d => colorFor(d.v),
          sizeScale: 1,
          pickable: true,
          updateTriggers: {
            getPosition: data,
            getOrientation: data,
            getColor: data,
          },
        }),
      ],
    });
    requestAnimationFrame(render);
  };
  requestAnimationFrame(render);
}
