import { getVehicle, getTrail, getAll } from './store';
import { ageSec, formatAge } from './freshness';
import { unfollow } from './follow';
import { fetchStopDetail, type StopDetail } from './api';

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

type DrawerMode = 'bus' | 'stop';
let el: HTMLDivElement | null = null;
let mode: DrawerMode = 'bus';
let currentId: string | null = null;
let currentStop: StopDetail | null = null;
let stopRouteQuery = '';
let liveTimer = 0;

export function init(): void {
  el = document.createElement('div');
  el.id = 'drawer';
  el.innerHTML = `
    <button class="drawer-close" aria-label="close">×</button>
    <div class="drawer-content"></div>
  `;
  document.body.appendChild(el);
  el.querySelector('.drawer-close')!.addEventListener('click', () => {
    if (mode === 'bus') unfollow(); else hide();
  });
}

export function show(id: string): void {
  mode = 'bus';
  currentId = id;
  currentStop = null;
  openDrawer();
  render();
  clearInterval(liveTimer);
  liveTimer = window.setInterval(render, 1000);
}

export async function showStop(stopId: string): Promise<void> {
  mode = 'stop';
  currentId = stopId;
  stopRouteQuery = '';
  openDrawer();
  // skeleton render before fetch
  const body = el?.querySelector('.drawer-content') as HTMLElement;
  if (body) body.innerHTML = `<div class="drawer-empty">loading stop…</div>`;
  const detail = await fetchStopDetail(stopId);
  if (!detail) {
    if (body) body.innerHTML = `<div class="drawer-empty">this stop could not be loaded.</div>`;
    return;
  }
  currentStop = detail;
  renderStop();
  clearInterval(liveTimer);
  liveTimer = window.setInterval(renderStop, 1500);
}

export function hide(): void {
  currentId = null;
  currentStop = null;
  if (el) el.classList.remove('open');
  document.body.classList.remove('drawer-open');
  clearInterval(liveTimer);
}

function openDrawer(): void {
  if (el) el.classList.add('open');
  document.body.classList.add('drawer-open');
}

function render(): void {
  if (!el || !currentId || mode !== 'bus') return;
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

function renderStop(): void {
  if (!el || !currentStop) return;
  const body = el.querySelector('.drawer-content') as HTMLElement;
  const stop = currentStop;
  const all = getAll();
  const query = stopRouteQuery.trim().toLowerCase();
  // for each route at the stop, find nearest live bus on that route, then sort
  // by live proximity so crowded stops show useful routes first.
  const routeRows = stop.routes.map(r => {
    const onRoute = all.filter(v => v.route_id === r.route_id);
    let nearest: { v: typeof onRoute[number]; km: number } | null = null;
    for (const v of onRoute) {
      const km = distanceKm({ lat: v.lat, lon: v.lon }, { lat: stop.lat, lon: stop.lon });
      if (!nearest || km < nearest.km) nearest = { v, km };
    }
    const label = r.route_name ? r.route_name : `Route ${r.route_id}`;
    return { route: r, label, nearest };
  }).filter(row => {
    if (!query) return true;
    return `${row.route.route_id} ${row.label}`.toLowerCase().includes(query);
  }).sort((a, b) => {
    const ak = a.nearest ? a.nearest.km : Number.POSITIVE_INFINITY;
    const bk = b.nearest ? b.nearest.km : Number.POSITIVE_INFINITY;
    return ak - bk || a.label.localeCompare(b.label);
  });

  const visibleRows = routeRows.slice(0, 18);
  const rows = visibleRows.map(({ route: r, label, nearest }) => {
    const chip = r.agency
      ? `<span class="chip chip-${r.agency.toLowerCase()}">${r.agency}</span>`
      : `<span class="chip chip-unk">?</span>`;
    const status = nearest
      ? `<span class="stop-near">${nearest.km < 1 ? `${Math.round(nearest.km * 1000)} m` : `${nearest.km.toFixed(1)} km`} away · ${nearest.v.speed_kmh.toFixed(0)} km/h</span>`
      : `<span class="stop-near stop-none">no live bus</span>`;
    return `<div class="stop-row">${chip}<span class="stop-route">${label}</span>${status}</div>`;
  });
  const truncatedNote = routeRows.length > visibleRows.length
    ? `<div class="drawer-hint">+${routeRows.length - visibleRows.length} more matching routes</div>`
    : '';

  body.innerHTML = `
    <div class="drawer-id">stop · ${stop.stop_id}</div>
    <div class="drawer-route">${stop.name || `Stop ${stop.stop_id}`}</div>
    <div class="drawer-status">${stop.routes.length} route${stop.routes.length === 1 ? '' : 's'} pass through here</div>
    <input id="stop-route-search" class="drawer-search" autocomplete="off" placeholder="filter routes at this stop…" value="${escapeAttr(stopRouteQuery)}" />
    <div class="stop-rows">
      ${rows.length ? rows.join('') : '<div class="drawer-empty">no matching routes.</div>'}
    </div>
    ${truncatedNote}
    <div class="drawer-hint">press <kbd>esc</kbd> to close</div>
  `;
  body.querySelector<HTMLInputElement>('#stop-route-search')?.addEventListener('input', evt => {
    stopRouteQuery = (evt.target as HTMLInputElement).value;
    renderStop();
    const input = body.querySelector<HTMLInputElement>('#stop-route-search');
    input?.focus();
    input?.setSelectionRange(stopRouteQuery.length, stopRouteQuery.length);
  });
}

function escapeAttr(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
