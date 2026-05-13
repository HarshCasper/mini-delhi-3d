import Fastify from 'fastify';
import cors from '@fastify/cors';
import 'dotenv/config';
import { getSnapshot, startPolling } from './otd-poller.js';
import { loadRoutes } from './enrichment.js';

const app = Fastify({ logger: true });
await app.register(cors, { origin: true });

app.get('/health', async () => {
  const snap = getSnapshot();
  return { ok: true, last_otd_ts: snap.feed_ts, vehicles_count: snap.vehicles.length };
});

app.get('/vehicles', async () => getSnapshot());

app.get('/stats', async () => {
  const snap = getSnapshot();
  let known = 0, stale = 0;
  for (const v of snap.vehicles) {
    if (v.agency) known++;
    if (v.stale) stale++;
  }
  return {
    feed_ts: snap.feed_ts,
    total: snap.vehicles.length,
    known_route: known,
    unknown_route: snap.vehicles.length - known,
    stale,
  };
});

loadRoutes();
const key = process.env.OTD_KEY;
if (!key) throw new Error('OTD_KEY missing');
startPolling(key, 30_000);

const port = Number(process.env.PORT ?? 4000);
await app.listen({ port, host: '0.0.0.0' });
