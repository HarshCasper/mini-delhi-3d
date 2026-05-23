import type mapboxgl from 'mapbox-gl';
import { getInterpolated } from './store';
import { CFG } from './config';
import * as drawer from './drawer';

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
    smoothBearing = here.bearing;
    map.easeTo({
      center: [here.lon, here.lat],
      zoom: 16,
      pitch: 55,
      bearing: here.bearing,
      duration: 1200,
    });
  }
  document.body.classList.add('following');
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(loop);
}

export function unfollow(): void {
  followedId = null;
  cancelAnimationFrame(raf);
  document.body.classList.remove('following');
  drawer.hide();
  if (map) {
    map.easeTo({
      pitch: CFG.defaultPitch,
      bearing: CFG.defaultBearing,
      zoom: CFG.defaultZoom,
      duration: 800,
    });
  }
}

// smooth the bearing on the camera to avoid jitter when ping-derived bearing flips.
let smoothBearing = 0;

function loop(): void {
  if (!followedId || !map) return;
  const here = getInterpolated(followedId, performance.timeOrigin + performance.now());
  if (here) {
    // shortest-arc lerp toward the new bearing
    const diff = ((here.bearing - smoothBearing + 540) % 360) - 180;
    smoothBearing = (smoothBearing + diff * 0.08 + 360) % 360;
    map.jumpTo({ center: [here.lon, here.lat], bearing: smoothBearing });
  }
  raf = requestAnimationFrame(loop);
}
