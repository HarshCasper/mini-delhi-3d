import { PathLayer } from '@deck.gl/layers';
import { getTrail } from './store';
import { setExtraLayers } from './vehicles-layer';
import { getFollowedId } from './follow';
import { tick as tickSnap, getSnappedPath } from './snap-fetcher';

let raf = 0;

export function start(): void {
  cancelAnimationFrame(raf);
  const tick = () => {
    const id = getFollowedId();
    if (!id) {
      setExtraLayers([]);
    } else {
      const trail = getTrail(id);
      if (trail.length >= 2) {
        // fire-and-forget snap update for the latest segment
        void tickSnap();
        // truncate to last 6 pings (~3 min at 30s cadence) for the visual trail
        const recent = trail.slice(-6);
        const linearPath = recent.map(p => [p.lon, p.lat]);
        const snapped = getSnappedPath();
        const useSnap = snapped && snapped.length >= 2;
        const path = useSnap ? snapped : linearPath;
        setExtraLayers([
          new PathLayer({
            id: 'trail',
            data: [{ path }],
            getPath: (d: any) => d.path,
            getColor: useSnap ? [120, 220, 255, 220] : [255, 255, 255, 180],
            getWidth: useSnap ? 5 : 4,
            widthUnits: 'pixels',
            capRounded: true,
            jointRounded: true,
          }),
        ]);
      } else {
        setExtraLayers([]);
      }
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}
