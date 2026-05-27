export const CFG = {
  // delhi NCR center (~connaught place)
  defaultCenter: [77.2167, 28.6315] as [number, number],
  defaultZoom: 12.6,
  defaultPitch: 55,
  defaultBearing: -22,
  // poll the server every 30s
  pollIntervalMs: 30_000,
  // animation
  segmentMs: 30_000,
  // freshness — fresh < stale < ghost
  staleAfterSec: 60,
  ghostAfterSec: 300,
  // when ghost: shrink the box slightly to indicate decay
  ghostScale: 0.7,
  // bus mesh dimensions (meters). FLAT and ELONGATED so they read as vehicles
  // from oblique camera angles. Real bus is ~12m long; we scale x6 for legibility
  // and keep height extremely short so they look like cars/buses, not towers.
  busLengthM: 80,
  busWidthM: 26,
  busHeightM: 12,
  busZOffsetM: 6,
};

// brightened, slightly desaturated for cinematic dark theme legibility
export const COLOR = {
  DTC: [255, 86, 110] as [number, number, number],     // signal pink-red
  DIMTS: [255, 174, 66] as [number, number, number],   // amber
  Unknown: [150, 168, 188] as [number, number, number], // cool steel
};
