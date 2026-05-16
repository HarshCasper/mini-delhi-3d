import mapboxgl from 'mapbox-gl';
import { CFG } from './config';
import { MAPBOX_TOKEN } from './env';

export function createMap(container: string): mapboxgl.Map {
  mapboxgl.accessToken = MAPBOX_TOKEN;
  const map = new mapboxgl.Map({
    container,
    style: 'mapbox://styles/mapbox/dark-v11',
    center: CFG.defaultCenter,
    zoom: CFG.defaultZoom,
    pitch: CFG.defaultPitch,
    bearing: CFG.defaultBearing,
    antialias: true,
  });
  return map;
}
