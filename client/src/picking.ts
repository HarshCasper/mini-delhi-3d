// listens for picks on the buses layer and forwards to follow mode.
import type mapboxgl from 'mapbox-gl';

let onPick: ((id: string) => void) | null = null;

export function setPickHandler(fn: (id: string) => void): void {
  onPick = fn;
}

export function attachPicking(map: mapboxgl.Map, overlay: any): void {
  map.getCanvas().addEventListener('click', evt => {
    const rect = map.getCanvas().getBoundingClientRect();
    const x = evt.clientX - rect.left;
    const y = evt.clientY - rect.top;
    const info = overlay.pickObject({ x, y, layerIds: ['buses'] });
    if (info?.object && onPick) onPick(info.object.id);
  });
}
