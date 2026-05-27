// translucent ground heatmap colored by CPCB AQI scale, interpolated across 21 stations.
// also a top-right badge showing the city average AQI/category.

import { HeatmapLayer } from '@deck.gl/aggregation-layers';
import { fetchAqi, type AqiPayload } from './api';

let payload: AqiPayload | null = null;
let enabled = false;
let badge: HTMLDivElement | null = null;
let poller = 0;

const STORAGE_KEY = 'mini-delhi-3d:air-on';

function readStored(): boolean {
  try { return localStorage.getItem(STORAGE_KEY) === '1'; } catch { return false; }
}

export function isAirOn(): boolean { return enabled; }

export async function load(): Promise<void> {
  try {
    payload = await fetchAqi();
    paintBadge();
  } catch (err) {
    console.warn('aqi load failed', err);
  }
}

function startPoller(): void {
  clearInterval(poller);
  // refresh client cache every 5 min; server polls upstream every 15
  poller = window.setInterval(() => { void load(); }, 5 * 60 * 1000);
}

export function setAirOn(on: boolean): void {
  enabled = on;
  document.body.classList.toggle('air-on', on);
  try { localStorage.setItem(STORAGE_KEY, on ? '1' : '0'); } catch {}
  paintBadge();
  if (on && !payload) void load();
  if (on) startPoller(); else clearInterval(poller);
}

export function toggleAir(): void {
  setAirOn(!enabled);
}

export function init(): void {
  badge = document.createElement('div');
  badge.id = 'aqi-badge';
  document.body.appendChild(badge);
  const stored = readStored();
  if (stored) setAirOn(true);
  else paintBadge();
}

function paintBadge(): void {
  if (!badge) return;
  if (!enabled || !payload) { badge.classList.remove('show'); return; }
  badge.classList.add('show');
  badge.style.borderColor = payload.city_avg_color;
  if (payload.loading) {
    badge.innerHTML = `
      <div class="aqi-num">--</div>
      <div class="aqi-meta">
        <span class="aqi-cat" style="color:${payload.city_avg_color}">loading</span>
        <span class="aqi-label">Delhi avg AQI (PM2.5)</span>
      </div>
    `;
    return;
  }
  badge.innerHTML = `
    <div class="aqi-num">${payload.city_avg_aqi}</div>
    <div class="aqi-meta">
      <span class="aqi-cat" style="color:${payload.city_avg_color}">${payload.city_avg_category}</span>
      <span class="aqi-label">Delhi avg AQI (PM2.5)</span>
    </div>
  `;
}

export function buildAqiLayers(): any[] {
  if (!enabled || !payload || !payload.stations.length) return [];
  return [
    new HeatmapLayer<any>({
      id: 'aqi-heatmap',
      data: payload.stations,
      getPosition: (d: any) => [d.lon, d.lat],
      getWeight: (d: any) => d.aqi,
      radiusPixels: 220,
      intensity: 1.1,
      threshold: 0.03,
      // CPCB scale: 0 good, 100 satisfactory, 200 moderate, 300 poor, 400 very poor, 500 severe
      colorRange: [
        [0, 228, 0, 0],
        [255, 255, 0, 150],
        [255, 126, 0, 190],
        [255, 0, 0, 215],
        [143, 63, 151, 235],
        [126, 0, 35, 250],
      ],
      opacity: 0.55,
      pickable: false,
    }),
  ];
}
