import Fastify from 'fastify';
import cors from '@fastify/cors';
import 'dotenv/config';
import { getSnapshot, startPolling } from './otd-poller.js';
import { loadRoutes } from './enrichment.js';
import { snap } from './snap-proxy.js';
import { loadGtfs, getAllRoutePolylines, getAllStops, getRoutesForStop, getStop } from './gtfs.js';
import { startAqiPolling, getAqi, waitForFirstAqi, isAqiReady } from './aqi-poller.js';

const app = Fastify({
  logger: {
    level: 'info',
    transport: process.env.NODE_ENV === 'production' ? undefined : { target: 'pino-pretty' },
  },
});
await app.register(cors, { origin: true });

app.get('/health', async () => {
  const snap = getSnapshot();
  const nowSec = Math.floor(Date.now() / 1000);
  return {
    ok: true,
    last_otd_ts: snap.feed_ts,
    feed_age_sec: snap.feed_ts ? nowSec - snap.feed_ts : null,
    vehicles_count: snap.vehicles.length,
  };
});

app.get('/vehicles', async () => getSnapshot());

app.get<{ Querystring: { from?: string; to?: string } }>('/snap', async (req, reply) => {
  const token = process.env.MAPBOX_TOKEN;
  if (!token) return reply.code(503).send({ error: 'no mapbox token' });
  const { from, to } = req.query;
  if (!from || !to) return reply.code(400).send({ error: 'from,to required' });
  const [lat1, lon1] = from.split(',').map(Number);
  const [lat2, lon2] = to.split(',').map(Number);
  const result = await snap(token, lat1, lon1, lat2, lon2);
  if (!result) return reply.code(204).send();
  return result;
});

// route polylines (the network skeleton) — cached, never changes during a run
let cachedRoutes: ReturnType<typeof getAllRoutePolylines> | null = null;
app.get('/routes', async () => {
  if (!cachedRoutes) cachedRoutes = getAllRoutePolylines();
  return { routes: cachedRoutes };
});

// all stops with majority-agency tag
let cachedStops: ReturnType<typeof getAllStops> | null = null;
app.get('/stops', async () => {
  if (!cachedStops) cachedStops = getAllStops();
  return { stops: cachedStops };
});

app.get<{ Params: { stop_id: string } }>('/stops/:stop_id', async (req, reply) => {
  const s = getStop(req.params.stop_id);
  if (!s) return reply.code(404).send({ error: 'not found' });
  return {
    stop_id: req.params.stop_id,
    name: s.name,
    lat: s.lat,
    lon: s.lon,
    routes: getRoutesForStop(req.params.stop_id),
  };
});

app.get('/aqi', async () => {
  if (!isAqiReady()) await waitForFirstAqi();
  return getAqi();
});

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
await loadGtfs();
const key = process.env.OTD_KEY;
if (!key) throw new Error('OTD_KEY missing');
startPolling(key, 30_000);
startAqiPolling();

const port = Number(process.env.PORT ?? 4000);
await app.listen({ port, host: '0.0.0.0' });
