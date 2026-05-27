import mapboxgl from 'mapbox-gl';
import { CFG } from './config';
import { MAPBOX_TOKEN } from './env';

const SKY_LAYER: mapboxgl.AnyLayer = {
  id: 'sky',
  type: 'sky',
  paint: {
    'sky-type': 'atmosphere',
    'sky-atmosphere-color': '#0e1726',
    'sky-atmosphere-sun-intensity': 5,
  },
};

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
  map.on('load', () => {
    addBuildings(map);
    map.addLayer(SKY_LAYER);
  });
  return map;
}

function addBuildings(map: mapboxgl.Map): void {
  const layers = map.getStyle().layers;
  const labelLayer = layers.find(
    (l: any) => l.type === 'symbol' && l.layout && l.layout['text-field'],
  );
  map.addLayer(
    {
      id: 'buildings-3d',
      source: 'composite',
      'source-layer': 'building',
      filter: ['==', 'extrude', 'true'],
      type: 'fill-extrusion',
      minzoom: 11,
      paint: {
        // height-shaded: short buildings stay dim, tall ones glow lighter
        'fill-extrusion-color': [
          'interpolate', ['linear'], ['get', 'height'],
          0, '#2a3140',
          30, '#3d4660',
          80, '#5a6582',
          200, '#7c87a8',
        ],
        'fill-extrusion-height': ['get', 'height'],
        'fill-extrusion-base': ['get', 'min_height'],
        'fill-extrusion-opacity': 0.92,
        'fill-extrusion-ambient-occlusion-intensity': 0.4,
      },
    },
    labelLayer?.id,
  );
}
