import { getVehicle } from './store';
import { ageSec, formatAge } from './freshness';
import { unfollow } from './follow';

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
    body.innerHTML = `<div class="drawer-empty">vehicle no longer in feed</div>`;
    return;
  }
  const age = ageSec(v.last_ping_ts);
  const routeLabel = v.route_name ? v.route_name : `Route ${v.route_id}`;
  const agency = v.agency ?? 'Unknown';
  const stale = age > 60;
  body.innerHTML = `
    <div class="drawer-id">${v.id}</div>
    <div class="drawer-route">${routeLabel}</div>
    <div class="drawer-row"><span>agency</span><b>${agency}</b></div>
    <div class="drawer-row"><span>speed</span><b>${v.speed_kmh.toFixed(1)} km/h</b></div>
    <div class="drawer-row"><span>bearing</span><b>${Math.round(v.bearing_deg)}°</b></div>
    <div class="drawer-row"><span>last ping</span><b class="${stale ? 'stale' : ''}">${formatAge(age)}</b></div>
  `;
}
