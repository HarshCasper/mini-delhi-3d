// 4.5s flyover from space to delhi NCR on first load.
import type mapboxgl from 'mapbox-gl';
import { CFG } from './config';

// skip intro if user has visited recently
const SKIP_KEY = 'mini-delhi-3d:intro-played';
let played = sessionStorage.getItem(SKIP_KEY) === '1';

export function isIntroPlaying(): boolean {
  return !played;
}

export function playIntro(map: mapboxgl.Map): Promise<void> {
  if (played) return Promise.resolve();
  // start position: zoomed-out over india, no tilt yet
  map.jumpTo({ center: [78.96, 22.59], zoom: 3.2, pitch: 0, bearing: 0 });
  return new Promise(resolve => {
    setTimeout(() => {
      map.flyTo({
        center: CFG.defaultCenter,
        zoom: CFG.defaultZoom,
        pitch: CFG.defaultPitch,
        bearing: CFG.defaultBearing,
        duration: 4500,
        essential: true,
      });
      map.once('moveend', () => {
        played = true;
        try { sessionStorage.setItem(SKIP_KEY, '1'); } catch {}
        resolve();
      });
    }, 250);
  });
}
