import type { Vehicle } from './types';
import { ageSec } from './freshness';

type AgencyKey = 'DTC' | 'DIMTS' | 'Unknown';
type PanelKey = 'search' | 'layers' | 'camera' | 'info';

const enabledAgencies: Record<AgencyKey, boolean> = {
  DTC: true, DIMTS: true, Unknown: true,
};

let routeQuery = '';
let bar: HTMLDivElement | null = null;
let panels: HTMLDivElement | null = null;
let activePanel: PanelKey | null = null;
let lastVehicles: Vehicle[] = [];

export function init(): void {
  bar = document.createElement('div');
  bar.id = 'filter-bar';
  bar.innerHTML = `
    <div class="brand">
      <span class="brand-title">mini-delhi-3d</span>
      <span class="brand-subtitle" id="feed-summary">waiting for OTD</span>
    </div>
    <div class="metric-strip">
      <div class="metric"><span id="metric-live">0</span><small>live</small></div>
      <div class="metric"><span id="metric-moving">0</span><small>moving</small></div>
      <div class="metric"><span id="metric-known">0%</span><small>identified</small></div>
    </div>
    <div class="agency-toggles">
      <button data-agency="DTC" class="pill on dtc">DTC <span class="pill-count">0</span></button>
      <button data-agency="DIMTS" class="pill on dimts">DIMTS <span class="pill-count">0</span></button>
      <button data-agency="Unknown" class="pill on unk">Unmapped <span class="pill-count">0</span></button>
    </div>
    <button id="query-chip" class="pill query-chip" hidden></button>
    <button id="random-bus" class="pill command">surprise me</button>
  `;
  document.body.appendChild(bar);

  panels = document.createElement('div');
  panels.id = 'control-panels';
  panels.innerHTML = `
    <section class="control-panel" data-panel="search" hidden>
      <div class="panel-title">Route Search</div>
      <input id="route-search" autocomplete="off" placeholder="route id, e.g. 727" />
      <div class="panel-note">Matches stay bright; non-matches fade so network context remains visible.</div>
    </section>
    <section class="control-panel" data-panel="layers" hidden>
      <div class="panel-title">Layers</div>
      <label><input type="checkbox" data-agency-box="DTC" checked /> DTC joined routes</label>
      <label><input type="checkbox" data-agency-box="DIMTS" checked /> DIMTS joined routes</label>
      <label><input type="checkbox" data-agency-box="Unknown" checked /> Unmapped live routes</label>
      <div class="panel-note">The current OTD feed joins to DIMTS and unmapped route ids; DTC may show zero until static data catches up.</div>
    </section>
    <section class="control-panel" data-panel="camera" hidden>
      <div class="panel-title">Tracking</div>
      <div class="cheat-row"><span>Click bus</span><span>follow</span></div>
      <div class="cheat-row"><span>Click map / Esc</span><span>release</span></div>
      <div class="cheat-row"><span>Right drag</span><span>tilt / rotate</span></div>
      <div class="cheat-row"><span>Wheel</span><span>zoom</span></div>
    </section>
    <section class="control-panel" data-panel="info" hidden>
      <div class="panel-title">Delhi Live Bus Map</div>
      <div class="panel-note">Live OTD VehiclePositions feed, refreshed every 30 seconds. Speeds are derived from GPS movement when the feed reports zero.</div>
      <div class="cheat-row"><span>Pan</span><span>mouse drag</span></div>
      <div class="cheat-row"><span>Box zoom</span><span>shift drag</span></div>
      <div class="cheat-row"><span>Fullscreen</span><span>control rail</span></div>
      <div class="cheat-row"><span>Hover bus</span><span>quick details</span></div>
    </section>
  `;
  document.body.appendChild(panels);

  bar.querySelectorAll<HTMLButtonElement>('button[data-agency]').forEach(btn => {
    btn.addEventListener('click', () => setAgency(btn.dataset.agency as AgencyKey, !enabledAgencies[btn.dataset.agency as AgencyKey]));
  });

  panels.querySelectorAll<HTMLInputElement>('input[data-agency-box]').forEach(input => {
    input.addEventListener('change', () => setAgency(input.dataset.agencyBox as AgencyKey, input.checked));
  });

  const search = panels.querySelector('#route-search') as HTMLInputElement;
  search.addEventListener('input', () => setRouteQuery(search.value.trim()));
}

export function updateFromVehicles(vehicles: Vehicle[]): void {
  lastVehicles = vehicles;
  const counts: Record<AgencyKey, number> = { DTC: 0, DIMTS: 0, Unknown: 0 };
  let moving = 0;
  let stale = 0;
  for (const v of vehicles) {
    counts[v.agency ?? 'Unknown']++;
    const age = ageSec(v.last_ping_ts);
    if (age <= 60 && v.speed_kmh > 1) moving++;
    if (v.stale || age > 60) stale++;
  }
  const known = counts.DTC + counts.DIMTS;
  setText('metric-live', vehicles.length.toLocaleString('en-IN'));
  setText('metric-moving', moving.toLocaleString('en-IN'));
  setText('metric-known', vehicles.length ? `${Math.round((known / vehicles.length) * 100)}%` : '0%');
  setText('feed-summary', `${stale.toLocaleString('en-IN')} stale ghosts`);
  for (const key of Object.keys(counts) as AgencyKey[]) {
    const btn = bar?.querySelector<HTMLButtonElement>(`button[data-agency="${key}"]`);
    const count = btn?.querySelector('.pill-count');
    if (count) count.textContent = counts[key].toLocaleString('en-IN');
    btn?.classList.toggle('empty', counts[key] === 0);
  }
}

export function visibility(v: Vehicle): number {
  const key: AgencyKey = v.agency ?? 'Unknown';
  if (!enabledAgencies[key]) return 0;
  if (!routeQuery) return 1;
  const hay = `${v.route_id} ${v.route_name ?? ''}`.toLowerCase();
  return hay.includes(routeQuery.toLowerCase()) ? 1 : 0.1;
}

export function passes(v: Vehicle): boolean {
  return visibility(v) > 0;
}

export function setRouteQuery(value: string): void {
  routeQuery = value;
  const input = panels?.querySelector<HTMLInputElement>('#route-search');
  if (input && input.value !== value) input.value = value;
  const chip = document.getElementById('query-chip') as HTMLButtonElement | null;
  if (!chip) return;
  chip.hidden = !value;
  chip.textContent = value ? `route ${value} x` : '';
}

export function togglePanel(panel: PanelKey): void {
  activePanel = activePanel === panel ? null : panel;
  panels?.querySelectorAll<HTMLElement>('.control-panel').forEach(el => {
    el.hidden = el.dataset.panel !== activePanel;
  });
  if (activePanel === 'search') {
    window.setTimeout(() => panels?.querySelector<HTMLInputElement>('#route-search')?.focus(), 50);
  }
}

export function closePanels(): void {
  activePanel = null;
  panels?.querySelectorAll<HTMLElement>('.control-panel').forEach(el => { el.hidden = true; });
}

export function onRandomClick(handler: () => void): void {
  document.getElementById('random-bus')!.addEventListener('click', handler);
}

function setAgency(key: AgencyKey, enabled: boolean): void {
  enabledAgencies[key] = enabled;
  bar?.querySelector<HTMLButtonElement>(`button[data-agency="${key}"]`)?.classList.toggle('on', enabled);
  const box = panels?.querySelector<HTMLInputElement>(`input[data-agency-box="${key}"]`);
  if (box) box.checked = enabled;
  updateFromVehicles(lastVehicles);
}

function setText(id: string, value: string): void {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

document.addEventListener('click', evt => {
  const target = evt.target as HTMLElement;
  if (target.id === 'query-chip') setRouteQuery('');
});
