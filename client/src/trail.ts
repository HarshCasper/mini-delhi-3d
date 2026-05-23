import { PathLayer } from '@deck.gl/layers';
import { getTrail } from './store';
import { setExtraLayers } from './vehicles-layer';
import { getFollowedId } from './follow';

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
        // truncate to last 6 pings (~3 min at 30s cadence) for the visual trail
        const recent = trail.slice(-6);
        const path = recent.map(p => [p.lon, p.lat]);
        setExtraLayers([
          new PathLayer({
            id: 'trail',
            data: [{ path }],
            getPath: (d: any) => d.path,
            getColor: [255, 255, 255, 200],
            getWidth: 4,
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
