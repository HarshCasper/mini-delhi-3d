// listens for picks on the buses layer and forwards to follow mode.
import type mapboxgl from 'mapbox-gl';
import { formatAge, ageSec } from './freshness';
import type { Vehicle } from './types';
import type { StopRecord } from './api';

let onPick: ((id: string) => void) | null = null;
let onStopPick: ((stopId: string) => void) | null = null;
let onEmptyPick: (() => void) | null = null;
let tooltip: HTMLDivElement | null = null;

export function setPickHandler(fn: (id: string) => void): void {
  onPick = fn;
}

export function setStopPickHandler(fn: (stopId: string) => void): void {
  onStopPick = fn;
}

export function setEmptyPickHandler(fn: () => void): void {
  onEmptyPick = fn;
}

const PICK_LAYERS = ['buses', 'bus-halos', 'stops'];

export function attachPicking(map: mapboxgl.Map, overlay: any): void {
  tooltip = document.createElement('div');
  tooltip.id = 'bus-tooltip';
  document.body.appendChild(tooltip);

  map.getCanvas().addEventListener('click', evt => {
    const rect = map.getCanvas().getBoundingClientRect();
    const x = evt.clientX - rect.left;
    const y = evt.clientY - rect.top;
    const info = overlay.pickObject({ x, y, layerIds: PICK_LAYERS, radius: 12 });
    if (!info?.object) { if (onEmptyPick) onEmptyPick(); return; }
    if (info.layer?.id === 'stops') {
      if (onStopPick) onStopPick(info.object.stop_id);
    } else {
      if (onPick) onPick(info.object.id);
    }
  });
  map.getCanvas().addEventListener('mousemove', evt => {
    const rect = map.getCanvas().getBoundingClientRect();
    const x = evt.clientX - rect.left;
    const y = evt.clientY - rect.top;
    const info = overlay.pickObject({ x, y, layerIds: PICK_LAYERS, radius: 12 });
    map.getCanvas().style.cursor = info?.object ? 'pointer' : '';
    if (info?.object && info.layer?.id === 'stops') {
      showStopTooltip(evt.clientX, evt.clientY, info.object);
    } else if (info?.object?.v) {
      showTooltip(evt.clientX, evt.clientY, info.object.v);
    } else {
      hideTooltip();
    }
  });
  map.getCanvas().addEventListener('mouseleave', hideTooltip);
}

function showTooltip(x: number, y: number, v: Vehicle): void {
  if (!tooltip) return;
  const route = v.route_name || `Route ${v.route_id || 'unknown'}`;
  const agency = v.agency ?? 'Unmapped';
  tooltip.innerHTML = `
    <div class="tip-id">${v.id}</div>
    <div class="tip-route">${route}</div>
    <div class="tip-meta">${agency} · ${Math.round(v.speed_kmh)} km/h · ${formatAge(ageSec(v.last_ping_ts))}</div>
  `;
  tooltip.style.transform = `translate(${x + 14}px, ${y + 14}px)`;
  tooltip.classList.add('show');
}

function hideTooltip(): void {
  tooltip?.classList.remove('show');
}

function showStopTooltip(x: number, y: number, stop: StopRecord): void {
  if (!tooltip) return;
  const agency = stop.agency === 'mixed' ? 'Mixed stop' : stop.agency === 'unmapped' ? 'Unmapped stop' : `${stop.agency} stop`;
  tooltip.innerHTML = `
    <div class="tip-id">stop · ${stop.stop_id}</div>
    <div class="tip-route">${stop.name || `Stop ${stop.stop_id}`}</div>
    <div class="tip-meta">${agency}</div>
  `;
  tooltip.style.transform = `translate(${x + 14}px, ${y + 14}px)`;
  tooltip.classList.add('show');
}
