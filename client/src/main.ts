import { createMap } from './map';
import { fetchVehicles } from './api';
import { ingest, getAll } from './store';
import { installLayer, getOverlay } from './vehicles-layer';
import { playIntro } from './intro';
import { createStatusBar, setStatus } from './overlay-ui';
import { attachPicking, setPickHandler } from './picking';
import * as follow from './follow';
import * as drawer from './drawer';
import { start as startTrail } from './trail';
import * as filterBar from './filter-bar';
import { CFG } from './config';
import './styles.css';

const statusBar = createStatusBar();

const map = createMap('map');

let consecutiveFailures = 0;
async function pollOnce(): Promise<void> {
  try {
    const snap = await fetchVehicles();
    ingest(snap, CFG.segmentMs);
    consecutiveFailures = 0;
    setStatus(statusBar, `${getAll().length} buses live`, true);
    setTimeout(() => setStatus(statusBar, '', false), 1800);
  } catch (err) {
    consecutiveFailures++;
    setStatus(statusBar, 'feed unavailable', true);
    console.error(`poll failed (${consecutiveFailures})`, err);
  }
}

map.on('load', () => {
  installLayer(map);
  follow.init(map);
  drawer.init();
  startTrail();
  const overlay = getOverlay();
  if (overlay) attachPicking(map, overlay);
  setPickHandler(id => { follow.follow(id); drawer.show(id); });
  filterBar.init();
  filterBar.onRandomClick(() => {
    const all = getAll().filter(v => v.speed_kmh > 5);
    if (!all.length) return;
    // weight by speed so faster buses are more likely picked
    const total = all.reduce((s, v) => s + v.speed_kmh, 0);
    let r = Math.random() * total;
    for (const v of all) {
      r -= v.speed_kmh;
      if (r <= 0) { follow.follow(v.id); drawer.show(v.id); return; }
    }
  });
  // poll once immediately so vehicles are queued when the camera arrives
  void pollOnce();
  void playIntro(map);
  setInterval(pollOnce, CFG.pollIntervalMs);
});

window.addEventListener('keydown', e => {
  if (e.key === 'Escape') { follow.unfollow(); drawer.hide(); }
});
