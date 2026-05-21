import { createMap } from './map';
import { fetchVehicles } from './api';
import { ingest } from './store';
import { installLayer } from './vehicles-layer';
import { playIntro } from './intro';
import { CFG } from './config';
import './styles.css';

const map = createMap('map');

let consecutiveFailures = 0;
async function pollOnce(): Promise<void> {
  try {
    const snap = await fetchVehicles();
    ingest(snap, CFG.segmentMs);
    consecutiveFailures = 0;
    console.log(`ingested ${snap.vehicles.length} vehicles`);
  } catch (err) {
    consecutiveFailures++;
    console.error(`poll failed (${consecutiveFailures})`, err);
  }
}

map.on('load', () => {
  installLayer(map);
  // poll once immediately so vehicles are queued when the camera arrives
  void pollOnce();
  void playIntro(map);
  setInterval(pollOnce, CFG.pollIntervalMs);
});
