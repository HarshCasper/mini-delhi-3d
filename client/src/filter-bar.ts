import type { Vehicle } from './types';

type AgencyKey = 'DTC' | 'DIMTS' | 'Unknown';

const enabledAgencies: Record<AgencyKey, boolean> = {
  DTC: true, DIMTS: true, Unknown: true,
};
let routeQuery = '';

export function init(): void {
  const bar = document.createElement('div');
  bar.id = 'filter-bar';
  bar.innerHTML = `
    <div class="brand">mini-delhi-3d</div>
    <div class="agency-toggles">
      <button data-agency="DTC" class="pill on dtc">DTC</button>
      <button data-agency="DIMTS" class="pill on dimts">DIMTS</button>
      <button data-agency="Unknown" class="pill on unk">Unknown</button>
    </div>
    <input id="route-search" placeholder="route number…" />
    <button id="random-bus" class="pill">surprise me</button>
  `;
  document.body.appendChild(bar);

  bar.querySelectorAll<HTMLButtonElement>('button[data-agency]').forEach(btn => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.agency as AgencyKey;
      enabledAgencies[k] = !enabledAgencies[k];
      btn.classList.toggle('on', enabledAgencies[k]);
    });
  });

  const search = bar.querySelector('#route-search') as HTMLInputElement;
  let debounce = 0;
  search.addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = window.setTimeout(() => { routeQuery = search.value.trim(); }, 120);
  });
}

export function passes(v: Vehicle): boolean {
  const key: AgencyKey = v.agency ?? 'Unknown';
  if (!enabledAgencies[key]) return false;
  if (routeQuery) {
    const hay = (v.route_id + ' ' + (v.route_name ?? '')).toLowerCase();
    if (!hay.includes(routeQuery.toLowerCase())) return false;
  }
  return true;
}

export function onRandomClick(handler: () => void): void {
  document.getElementById('random-bus')!.addEventListener('click', handler);
}
