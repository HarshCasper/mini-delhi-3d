// quick mock server returning a fake snapshot for offline development.
// node scripts/mock-server.mjs
import http from 'node:http';

const N = 200;
let t = 0;
function snapshot() {
  t++;
  const now = Math.floor(Date.now() / 1000);
  const vehicles = Array.from({ length: N }, (_, i) => {
    const phi = (i / N) * Math.PI * 2;
    const r = 0.08 + 0.04 * Math.sin(t / 30 + i);
    return {
      id: `MOCK${i}`,
      route_id: `${100 + (i % 20)}`,
      route_name: i % 2 === 0 ? 'Mock Route' : undefined,
      agency: i % 3 === 0 ? 'DTC' : i % 3 === 1 ? 'DIMTS' : undefined,
      lat: 28.61 + r * Math.sin(phi + t / 60),
      lon: 77.21 + r * Math.cos(phi + t / 60),
      speed_kmh: 20,
      bearing_deg: (phi * 180 / Math.PI + t * 6) % 360,
      last_ping_ts: now,
      stale: false,
    };
  });
  return { feed_ts: now, vehicles };
}

http.createServer((req, res) => {
  res.setHeader('access-control-allow-origin', '*');
  if (req.url === '/vehicles') {
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(snapshot()));
  } else {
    res.statusCode = 404; res.end();
  }
}).listen(4000, () => console.log('mock on :4000'));
