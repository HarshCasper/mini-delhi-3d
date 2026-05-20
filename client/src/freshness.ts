// derive 'staleness factor' [0..1] from age — used to dim ghosts visually.
import { CFG } from './config';

export function staleFactor(lastPingTs: number): number {
  const nowSec = Math.floor(Date.now() / 1000);
  const age = nowSec - lastPingTs;
  if (age <= CFG.staleAfterSec) return 0;
  if (age >= CFG.ghostAfterSec) return 1;
  // ease-in: subtle in the middle, drops off harder near the ghost edge.
  const t = (age - CFG.staleAfterSec) / (CFG.ghostAfterSec - CFG.staleAfterSec);
  return t * t;
}

export function ageSec(lastPingTs: number): number {
  return Math.floor(Date.now() / 1000) - lastPingTs;
}

export function formatAge(sec: number): string {
  if (sec < 60) return `${sec}s ago`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s ? `${m}m ${s}s ago` : `${m}m ago`;
}
