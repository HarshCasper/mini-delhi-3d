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

loadRoutes();
const key = process.env.OTD_KEY;
if (!key) throw new Error('OTD_KEY missing');
startPolling(key, 30_000);

const port = Number(process.env.PORT ?? 4000);
await app.listen({ port, host: '0.0.0.0' });
