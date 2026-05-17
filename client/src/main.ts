import { createMap } from './map';
import { fetchVehicles } from './api';
import { ingest } from './store';
import { installLayer } from './vehicles-layer';
import { CFG } from './config';
import './styles.css';

const map = createMap('map');

async function pollOnce(): Promise<void> {
  try {
    const snap = await fetchVehicles();
    ingest(snap, CFG.segmentMs);
    console.log(`ingested ${snap.vehicles.length} vehicles`);
  } catch (err) {
    console.error('poll failed', err);
  }
}

map.on('load', () => {
  installLayer(map);
  void pollOnce();
  setInterval(pollOnce, CFG.pollIntervalMs);
});
