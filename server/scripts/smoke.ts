// quick check that decoding works end-to-end
import 'dotenv/config';
import { pollOnce, getSnapshot } from '../src/otd-poller.js';

const key = process.env.OTD_KEY;
if (!key) { console.error('OTD_KEY missing'); process.exit(1); }
await pollOnce(key);
const snap = getSnapshot();
console.log('feed_ts:', snap.feed_ts);
console.log('vehicles:', snap.vehicles.length);
console.log('sample:', snap.vehicles.slice(0, 3));
