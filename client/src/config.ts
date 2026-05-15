export const CFG = {
  // delhi NCR center (~connaught place)
  defaultCenter: [77.21, 28.61] as [number, number],
  defaultZoom: 10.5,
  defaultPitch: 60,
  defaultBearing: -15,
  // poll the server every 30s
  pollIntervalMs: 30_000,
  // animation
  segmentMs: 30_000,
  // freshness
  staleAfterSec: 60,
  ghostAfterSec: 300,
  // bus mesh dimensions (meters)
  busLengthM: 10,
  busWidthM: 3,
  busHeightM: 3,
  busZOffsetM: 28,
};

export const COLOR = {
  DTC: [230, 57, 70] as [number, number, number],
  DIMTS: [247, 127, 0] as [number, number, number],
  Unknown: [108, 122, 137] as [number, number, number],
};
