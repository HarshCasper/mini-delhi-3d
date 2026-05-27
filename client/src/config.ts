export const CFG = {
  // delhi NCR center (~connaught place)
  defaultCenter: [77.21, 28.61] as [number, number],
  defaultZoom: 11.4,
  defaultPitch: 60,
  defaultBearing: -15,
  // poll the server every 30s
  pollIntervalMs: 30_000,
  // animation
  segmentMs: 30_000,
  // freshness — fresh < stale < ghost
  staleAfterSec: 60,
  ghostAfterSec: 300,
  // when ghost: shrink the box slightly to indicate decay
  ghostScale: 0.7,
  // bus mesh dimensions (meters) — intentionally chunky; real buses (~12m)
  // are sub-pixel at city zoom. Tuned for default zoom ~11.
  busLengthM: 220,
  busWidthM: 100,
  busHeightM: 120,
  busZOffsetM: 80,
};

export const COLOR = {
  DTC: [240, 80, 90] as [number, number, number],
  DIMTS: [255, 150, 30] as [number, number, number],
  Unknown: [120, 135, 150] as [number, number, number],
};
