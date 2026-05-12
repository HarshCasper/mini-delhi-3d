// keep a small rolling buffer of recent pings per vehicle to derive bearing.

interface Ping { lat: number; lon: number; ts: number; }

const RING_SIZE = 5;
const buffers = new Map<string, Ping[]>();

export function pushPing(id: string, lat: number, lon: number, ts: number): void {
  let buf = buffers.get(id);
  if (!buf) { buf = []; buffers.set(id, buf); }
  buf.push({ lat, lon, ts });
  if (buf.length > RING_SIZE) buf.shift();
}

export function getBearing(id: string): number {
  const buf = buffers.get(id);
  if (!buf || buf.length < 2) return 0;
  // average bearing across adjacent pairs to smooth jitter
  let sx = 0, sy = 0;
  for (let i = 1; i < buf.length; i++) {
    const b = bearingDeg(buf[i - 1].lat, buf[i - 1].lon, buf[i].lat, buf[i].lon);
    const r = (b * Math.PI) / 180;
    sx += Math.cos(r); sy += Math.sin(r);
  }
  return ((Math.atan2(sy, sx) * 180) / Math.PI + 360) % 360;
}

function bearingDeg(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const y = Math.sin(toRad(bLon - aLon)) * Math.cos(toRad(bLat));
  const x = Math.cos(toRad(aLat)) * Math.sin(toRad(bLat))
          - Math.sin(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.cos(toRad(bLon - aLon));
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function getLastPing(id: string): Ping | undefined {
  const buf = buffers.get(id);
  return buf?.[buf.length - 1];
}

export function dropStale(now: number, maxAgeSec: number): void {
  for (const [id, buf] of buffers) {
    const last = buf[buf.length - 1];
    if (!last || now - last.ts > maxAgeSec) buffers.delete(id);
  }
}
