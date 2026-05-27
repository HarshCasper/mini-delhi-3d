import { getVehicle, getTrail } from './store';
import { ageSec, formatAge } from './freshness';
import { unfollow } from './follow';

// derive a friendly status sentence from speed + freshness
function statusLine(speedKmh: number, ageS: number): string {
  if (ageS > 60) return `out of contact for ${formatAge(ageS).replace(' ago', '')}`;
  if (speedKmh < 1) return 'standing — at a stop or in traffic';
  if (speedKmh < 12) return 'rolling slowly';
  if (speedKmh < 28) return 'moving in city traffic';
  return 'making good time';
}

function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const s = Math.sin(dLat / 2) ** 2
          + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

let el: HTMLDivElement | null = null;
let currentId: string | null = null;
let liveTimer = 0;

export function init(): void {
  el = document.createElement('div');
  el.id = 'drawer';
  el.innerHTML = `
    <button class="drawer-close" aria-label="close">×</button>
    <div class="drawer-content"></div>
  `;
  document.body.appendChild(el);
  el.querySelector('.drawer-close')!.addEventListener('click', () => unfollow());
}

export function show(id: string): void {
  currentId = id;
  if (el) el.classList.add('open');
  render();
  clearInterval(liveTimer);
  liveTimer = window.setInterval(render, 1000);
}

export function hide(): void {
  currentId = null;
  if (el) el.classList.remove('open');
  clearInterval(liveTimer);
}

function render(): void {
  if (!el || !currentId) return;
  const v = getVehicle(currentId);
  const body = el.querySelector('.drawer-content') as HTMLElement;
  if (!v) {
    body.innerHTML = `<div class="drawer-empty">this bus is no longer in the feed.</div>`;
    return;
  }
  const age = ageSec(v.last_ping_ts);
  const routeLabel = v.route_name ? v.route_name : `Route ${v.route_id}`;
  const agencyLabel = v.agency
    ? (v.agency === 'DTC' ? 'Delhi Transport Corporation' : 'DIMTS Cluster Bus')
    : 'route not yet identified';
  const status = statusLine(v.speed_kmh, age);
  const speedLabel = age > 60 ? 'last observed speed' : 'derived live speed';
  const trail = getTrail(v.id);
  let trailDistanceKm = 0;
  for (let i = 1; i < trail.length; i++) {
    trailDistanceKm += distanceKm(trail[i - 1], trail[i]);
  }
  const minutesObserved = trail.length >= 2
    ? Math.round((trail[trail.length - 1].ts - trail[0].ts) / 60)
    : 0;

  const agencyChip = v.agency
    ? `<span class="chip chip-${v.agency.toLowerCase()}">${v.agency}</span>`
    : `<span class="chip chip-unk">unidentified</span>`;

  body.innerHTML = `
    <div class="drawer-id">${v.id}</div>
    <div class="drawer-route">${routeLabel}</div>
    <div class="drawer-agency">${agencyChip}<span class="agency-name">${agencyLabel}</span></div>
    <div class="drawer-status">${status}</div>

    <div class="drawer-stat">
      <div class="stat-val">${v.speed_kmh.toFixed(0)}<span class="stat-unit">km/h</span></div>
      <div class="stat-label">${speedLabel}</div>
    </div>
    <div class="drawer-stat-row">
      <div class="drawer-stat-mini">
        <div class="stat-val-mini">${Math.round(v.bearing_deg)}°</div>
        <div class="stat-label">heading</div>
      </div>
      <div class="drawer-stat-mini">
        <div class="stat-val-mini">${trailDistanceKm.toFixed(1)}<span class="stat-unit-mini">km</span></div>
        <div class="stat-label">trail · ${minutesObserved}m</div>
      </div>
      <div class="drawer-stat-mini">
        <div class="stat-val-mini ${age > 60 ? 'stale' : ''}">${formatAge(age)}</div>
        <div class="stat-label">last ping</div>
      </div>
    </div>

    <div class="drawer-hint">press <kbd>esc</kbd> to release</div>
  `;
}
