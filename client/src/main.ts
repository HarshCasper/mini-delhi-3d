import { createMap } from './map';
import { fetchVehicles } from './api';
import { ingest, getAll } from './store';
import { installLayer, getOverlay } from './vehicles-layer';
import { playIntro } from './intro';
import { createStatusBar, setStatus } from './overlay-ui';
import { attachPicking, setEmptyPickHandler, setPickHandler, setStopPickHandler } from './picking';
import * as follow from './follow';
import * as drawer from './drawer';
import { start as startTrail } from './trail';
import * as filterBar from './filter-bar';
import { install as installClock } from './clock';
import { loadRoutes as loadRouteLayer } from './routes-layer';
import { loadStops as loadStopsLayer, setZoom as setStopsZoom } from './stops-layer';
import * as aqi from './aqi-layer';
import { installControls } from './controls';
import { ageSec } from './freshness';
import { CFG } from './config';
import './styles.css';

const statusBar = createStatusBar();

const map = createMap('map');
(window as any).__map = map;

let consecutiveFailures = 0;
async function pollOnce(): Promise<void> {
  try {
    const snap = await fetchVehicles();
    ingest(snap, CFG.segmentMs);
    filterBar.updateFromVehicles(snap.vehicles);
    consecutiveFailures = 0;
    setStatus(statusBar, `${snap.vehicles.length} buses live`, true);
    setTimeout(() => setStatus(statusBar, '', false), 1800);
  } catch (err) {
    consecutiveFailures++;
    if (consecutiveFailures > 2) {
      setStatus(statusBar, 'feed unavailable — retrying', true);
    }
    if (consecutiveFailures === 1) console.warn('poll failed', err);
  }
}

map.on('error', e => {
  console.warn('map error', e?.error?.message ?? e);
});

map.on('load', () => {
  installLayer(map);
  void loadRouteLayer();
  void loadStopsLayer();
  aqi.init();
  setStopsZoom(map.getZoom());
  map.on('zoom', () => setStopsZoom(map.getZoom()));
  follow.init(map);
  drawer.init();
  startTrail();
  // small delay so the deck overlay is fully wired before we attach picking
  setTimeout(() => {
    const overlay = getOverlay();
    if (overlay) attachPicking(map, overlay);
  }, 50);
  setPickHandler(id => { filterBar.closePanels(); follow.follow(id); drawer.show(id); });
  setStopPickHandler(stopId => {
    filterBar.closePanels();
    // only release the camera if we were already following a bus
    if (follow.getFollowedId()) follow.unfollow();
    void drawer.showStop(stopId);
  });
  setEmptyPickHandler(() => {
    if (follow.getFollowedId()) follow.unfollow();
    else drawer.hide();
  });
  filterBar.init();
  installControls(map);
  installClock();
  filterBar.onRandomClick(() => {
    // pool of moving buses, weighted by speed for drama
    const all = getAll().filter(v => v.speed_kmh > 5 && ageSec(v.last_ping_ts) <= 60);
    if (!all.length) {
      // fallback: any vehicle at all
      const any = getAll();
      if (any.length) {
        const pick = any[Math.floor(Math.random() * any.length)];
        filterBar.closePanels(); follow.follow(pick.id); drawer.show(pick.id);
      }
      return;
    }
    const total = all.reduce((s, v) => s + v.speed_kmh, 0);
    let r = Math.random() * total;
    for (const v of all) {
      r -= v.speed_kmh;
      if (r <= 0) { filterBar.closePanels(); follow.follow(v.id); drawer.show(v.id); return; }
    }
  });
  // poll once immediately so vehicles are queued when the camera arrives
  void pollOnce();
  void playIntro(map);
  setInterval(pollOnce, CFG.pollIntervalMs);
});

window.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (document.activeElement instanceof HTMLInputElement) {
      document.activeElement.blur();
      filterBar.closePanels();
    }
    if (follow.getFollowedId()) follow.unfollow();
    else drawer.hide();
  }
});
