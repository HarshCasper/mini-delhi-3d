import type mapboxgl from 'mapbox-gl';
import { getInterpolated } from './store';
import { CFG } from './config';

let followedId: string | null = null;
let map: mapboxgl.Map | null = null;
let raf = 0;

export function init(m: mapboxgl.Map): void {
  map = m;
}

export function getFollowedId(): string | null {
  return followedId;
}

export function follow(id: string): void {
  if (!map) return;
  followedId = id;
  const here = getInterpolated(id, performance.timeOrigin + performance.now());
  if (here) {
    map.easeTo({
      center: [here.lon, here.lat],
      zoom: 16,
      pitch: 55,
      bearing: here.bearing,
      duration: 1200,
    });
  }
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(loop);
}

export function unfollow(): void {
  followedId = null;
  cancelAnimationFrame(raf);
  if (map) {
    map.easeTo({
      pitch: CFG.defaultPitch,
      bearing: CFG.defaultBearing,
      zoom: CFG.defaultZoom,
      duration: 800,
    });
  }
}

function loop(): void {
  if (!followedId || !map) return;
  const here = getInterpolated(followedId, performance.timeOrigin + performance.now());
  if (here) {
    map.jumpTo({ center: [here.lon, here.lat], bearing: here.bearing });
  }
  raf = requestAnimationFrame(loop);
}
