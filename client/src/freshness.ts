// derive 'staleness factor' [0..1] from age — used to dim ghosts visually.
import { CFG } from './config';

export function staleFactor(lastPingTs: number): number {
  const nowSec = Math.floor(Date.now() / 1000);
  const age = nowSec - lastPingTs;
  if (age <= CFG.staleAfterSec) return 0;
  if (age >= CFG.ghostAfterSec) return 1;
  return (age - CFG.staleAfterSec) / (CFG.ghostAfterSec - CFG.staleAfterSec);
}
