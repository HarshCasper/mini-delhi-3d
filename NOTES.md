# project notes

Working notes for `mini-delhi-3d`: a local, screenshare-grade Delhi live bus map inspired by Mini Tokyo 3D, but constrained by the OTD Delhi data model.

## otd documentation

- Docs page: `https://otd.delhi.gov.in/documentation/`
- Static data page: `https://otd.delhi.gov.in/data/static`
- Realtime access page: `https://otd.delhi.gov.in/data/realtime`
- The docs only document one realtime endpoint:
  - `https://otd.delhi.gov.in/api/realtime/VehiclePositions.pb?key=<OTD_KEY>`
- Probed nearby GTFS-RT-style endpoints:
  - `/api/realtime/TripUpdates.pb` -> 404
  - `/api/realtime/Alerts.pb` -> 404
  - `/api/realtime/VehiclePositions` -> 404
  - `/api/realtime/VehiclePositions.json` -> 404
- Current conclusion: OTD exposes VehiclePositions only. No public TripUpdates, Alerts, JSON variant, or agency-specific realtime endpoint was found.

## realtime feed shape

- Format: GTFS-Realtime protobuf.
- Feed header observed:
  - `gtfs_realtime_version`: `2.0`
  - `incrementality`: `FULL_DATASET`
- Typical snapshot during investigation: about 4,800-5,000 vehicle entities.
- Each entity generally has:
  - `entity.id`
  - `vehicle.trip.trip_id`
  - `vehicle.trip.route_id`
  - `vehicle.trip.start_time`
  - `vehicle.trip.start_date`
  - `vehicle.trip.schedule_relationship`
  - `vehicle.position.latitude`
  - `vehicle.position.longitude`
  - `vehicle.position.speed`
  - `vehicle.timestamp`
  - `vehicle.vehicle.id`
  - `vehicle.vehicle.label`
- It does **not** include:
  - `agency_id`
  - `current_stop_sequence`
  - next stop
  - delay / schedule adherence
  - route shape
  - bearing / heading
- `position.speed` is often `0` for every vehicle in a snapshot, so client-visible speed must be derived from successive GPS pings.
- `trip.schedule_relationship` is mixed in practice. Earlier snapshots looked mostly `ADDED`; a later checked snapshot had roughly:
  - `SCHEDULED`: 1,392
  - `ADDED`: 3,459
- Treat realtime as ground truth. Do not assume static schedules are aligned.

## static gtfs

- Downloaded from OTD Static Data via the site form.
- Server response for `GTFS.zip`:
  - `Last-Modified: Thu, 20 Jun 2024 11:06:39 GMT`
  - size around 53 MB
- The page says Static Data was last updated June 20, 2024.
- Files in the current static bundle:
  - `agency.txt`
  - `calendar.txt`
  - `routes.txt`
  - `trips.txt`
  - `stop_times.txt`
  - `stops.txt`
  - `fare_attributes.txt`
  - `fare_rules.txt`
- `routes.txt` has 2,403 route rows plus header.
- `agency.txt` has DTC and DIMTS.
- `trips.txt` has about 89k trip rows.
- `stop_times.txt`, `fare_attributes.txt`, and `fare_rules.txt` are very large.
- There is no useful `shapes.txt`; we cannot render route corridors from static GTFS.

## route / agency join reality

The realtime feed has no agency field, so the only honest agency join is:

`VehiclePositions.vehicle.trip.route_id -> static routes.txt.route_id -> routes.txt.agency_id`

Observed live snapshot during investigation:

- Realtime entities: 4,851
- Realtime entities with route_id: 4,851
- Unique realtime route_ids: 1,357
- Vehicle rows matched to static `routes.txt`: 1,344
- Vehicle rows unmatched: 3,507
- Unique route_ids matched to static DIMTS: 353
- Unique route_ids matched to static DTC: 0
- Unique route_ids unmatched: 1,004

Resulting agency counts:

- DTC: 0
- DIMTS: 1,344
- Unknown / unmapped: 3,507

## why dtc does not show up

This is a data alignment problem, not a rendering problem.

- Realtime `route_id` values observed: numeric range roughly `1..3304`.
- Static DTC route IDs in OTD `routes.txt`: all are `>= 5000`.
- Static DIMTS route IDs include many IDs in the realtime range.

Static route ID distribution observed:

- DTC:
  - `<1000`: 0
  - `1000..3304`: 0
  - `3305..4999`: 0
  - `>=5000`: 1,225
- DIMTS:
  - `<1000`: 399
  - `1000..3304`: 417
  - `3305..4999`: 0
  - `>=5000`: 362

Therefore, no current realtime route ID overlaps with static DTC route IDs. Any live vehicle that joins static GTFS joins DIMTS; everything else must be treated as unmapped.

Do **not** label unknown vehicles as DTC. Some unknown vehicles may be DTC, but the current public OTD data does not prove that.

## trip join reality

Joining realtime `trip_id` to static `trips.txt` is not a viable workaround.

Observed snapshot:

- Realtime entities: 4,851
- Static trips: about 89,393
- Realtime `trip_id` values matching static `trips.txt`: 45
- Matching trip IDs whose static route also matched realtime route: 45

Conclusion: current realtime trip identifiers are also mostly from a newer/different operational namespace than the published static GTFS.

## what data is lacking

To classify DTC honestly, we need at least one of:

- A current OTD static GTFS bundle whose `routes.txt` and `trips.txt` match the realtime feed.
- `agency_id` or operator in `VehiclePositions`.
- A current OTD route master table mapping realtime `route_id` to DTC/DIMTS.
- A vehicle master table mapping bus registration / vehicle id to agency.
- Separate DTC and DIMTS realtime endpoints or query filters.

Until then, product copy should say:

- `DIMTS` when static join proves DIMTS.
- `Unmapped` or `Unknown` when static join fails.
- Avoid implying unknown equals DTC.

## current display policy

- DTC chip can remain in the UI because static GTFS contains DTC routes, but it will often show `0`.
- Layer panel should explain that the current OTD realtime route IDs join to DIMTS and unmapped routes only.
- Drawer should display:
  - Known agency when joined.
  - `Unmapped` / `route not yet identified` when not joined.
- Route label:
  - Use static route name when joined.
  - Else `Route {route_id}`.

## speed strategy

- OTD `position.speed` is frequently zero across the entire feed.
- Server now normalizes speed:
  - Use feed speed when it is non-zero.
  - Otherwise derive speed from previous accepted ping using haversine distance / elapsed seconds.
  - Clamp derived speed to a bus-plausible cap to hide GPS jumps.
- Drawer wording:
  - Fresh pings: `derived live speed`.
  - Stale pings: `last observed speed`.

## data quality

- Keep only vehicles inside rough Delhi NCR bbox:
  - lat `[28.30..28.95]`
  - lon `[76.70..77.50]`
- Drop pings implying more than 300 km/h before they enter bearing/speed buffers.
- Keep unseen vehicles as ghosts for up to 5 minutes.

## bearing strategy

- Realtime feed has no bearing.
- Server maintains a rolling 5-ping buffer per vehicle.
- Bearing is vector-mean of adjacent-pair bearings.
- Vehicles at rest hold last known bearing.
- Follow camera smooths bearing via shortest-arc interpolation to reduce jitter.

## freshness rules

- Fresh: age <= 60s.
- Stale: 60s < age <= 300s.
- Ghost: age > 300s, server purges.
- Stale vehicles are dimmed/desaturated and should not count as actively moving in UI metrics.
- Client also checks local age because a vehicle can age past 60s between server polls.

## gtfs pipeline (v2)

- Server loads `stops.txt`, `trips.txt`, `stop_times.txt` at boot via streaming readline (no full-file buffer).
- Boot time: ~1.5s on M-series Mac. Memory: ~500MB peak during stop_times scan, ~200MB steady state.
- Per-route polyline = the LONGEST trip per route_id, ordered stop_ids resolved to lat/lon. ~2,400 routes with geometry.
- `stop_times.txt` is 136MB so NOT committed; `server/scripts/fetch-gtfs.sh` re-downloads from OTD via CSRF form POST.
- Endpoints: `/routes` (cached polylines), `/stops` (cached stop list with majority-agency), `/stops/:id` (detail).
- Per-stop agency: majority vote across routes serving that stop. Tie → 'mixed'. No joins → 'unmapped'.

## aqi + emissions (v2)

- AQI data source: **open-meteo air-quality API** (`https://air-quality-api.open-meteo.com/v1/air-quality`). No API key needed. OpenAQ v3 requires a key and v1/v2 are retired.
- Server samples 21 hard-coded lat/lon stations across NCR (matching CPCB monitor neighborhoods) and converts PM2.5 to CPCB-AQI bands. Poll cadence: every 15 min.
- `GET /aqi` returns `{stations[], city_avg_aqi, city_avg_category, city_avg_color, last_updated}`.
- Client renders the dome as `HeatmapLayer` from `@deck.gl/aggregation-layers`. Opacity 0.55, radius 220px, intensity 1.1 — tuned so it reads under the route lines.
- The "Air" button on the right control rail toggles BOTH the AQI dome and the emissions wisps. State persisted to localStorage as `mini-delhi-3d:air-on`.
- Top-right `#aqi-badge` shows the current city-avg AQI + category + colored left border keyed to severity. Hidden while drawer is open via body class.
- Emissions plumes: per-bus, only render when Air is on AND speed_kmh > 6 AND not stale. Path length `min(160, 40 + speed * 3.2)` meters behind the bus along the negation of bearing.
- CPCB color band reference: 0-50 #00E400, 51-100 #FFFF00, 101-200 #FF7E00, 201-300 #FF0000, 301-400 #8F3F97, 401+ #7E0023.

## stop pylons (v2)

- `client/src/stops-layer.ts` renders 10,559 stops as deck.gl `ColumnLayer` (extruded cylinders).
- Visible only at `map.getZoom() >= 14`. We listen on `map.on('zoom')` and toggle a `zoomEnabled` flag the render loop reads.
- Per-stop majority-agency color (DTC red, DIMTS amber, mixed warm-tan, unmapped cool-gray).
- Click handling: picking.ts now identifies layer.id === 'stops' and dispatches to `setStopPickHandler`. Important: do NOT call `follow.unfollow()` unless already following — it eases the camera back to default and confuses stop interaction.
- Drawer has two modes (`bus` and `stop`). `showStop()` fetches `/stops/:id`, renders stop name + up-to-12 routes + nearest live bus per route (haversine-min across `getAll()` filtered by route_id).

## route layer rendering

- `client/src/routes-layer.ts` uses two deck.gl PathLayers.
- Base ambient: width 1.4px, alpha 55, agency-tinted with route_id hash hue micro-variation (±15°).
- Pulse: width 2.4px, alpha 180, head 12% of polyline length, period 8s, phase-shifted per route_id so the city twinkles instead of pulsing in unison.
- Pulse slice data is cached by `floor(now/80)` so the expensive slice arrays are rebuilt only at the ~12fps pulse cadence, not on every render frame.
- Each route precomputes color, phase, cumulative segment lengths, and total line length once after `/routes` loads.

## rendering

- deck.gl `SimpleMeshLayer` renders one elongated bus mesh per vehicle.
- `ScatterplotLayer` adds soft halos for legibility and picking.
- `LineLayer` adds short motion streaks for fresh moving vehicles.
- One overlay instance; layers update in a `requestAnimationFrame` loop.
- `store.ts` interpolates vehicles between snapshots.
- Search now fades non-matches instead of removing them entirely, preserving network context.
- Bus mesh orientation is `[0, -bearing, 0]`. A previous `[0, -bearing, 90]` roll made boxes stand on their side at street zoom, showing as fins/spikes instead of buses.
- Bus dimensions are intentionally close to real city-bus proportions; make visibility changes with halos/streaks before enlarging the mesh.

## snap upgrade

- Only the currently followed bus gets road-snapped through `/snap`.
- `/snap` proxies Mapbox Directions and uses rounded-coordinate LRU cache.
- Everyone else stays linear-interpolated to avoid cost and latency.
- Trail uses road-snapped geometry when available, otherwise raw pings.

## follow mode

- Click a bus or use `surprise me` to follow.
- ESC, drawer close, or map click releases follow mode.
- Follow mode closes transient control panels so the drawer is the focus.
- Camera locks near the bus, keeps pitch, and follows bearing.
- Drawer shows compact route, agency, status, speed, heading, trail, and last ping.
- ESC blurs focused text inputs before closing follow/drawer state. Without this, route-search focus could swallow the intended release interaction. Empty-map clicks and ESC only call `follow.unfollow()` when a bus is actually followed, so stop drawers do not reset the camera.

## v2 audit fixes

- Stop drawer/control rail overlap: root cause was rail spacing tied only to `body.following`; stop drawers open without follow mode. Drawer open/close now toggles `body.drawer-open`, and the rail/panels reserve drawer space for both bus and stop drawers.
- Stop drawer route list: crowded stops now sort routes with live buses first, expose search-within-stop, and place route status on its own row. The old two-column row clipped `no live bus` text and hid useful routes behind truncation.
- Stop hover tooltip: picking stops previously called the bus tooltip with `info.object.v`, which does not exist for stops. Stops now render a stop-specific tooltip.
- AQI cold start: `/aqi` now waits briefly for the first poll and returns `loading: true` if upstream data is still unavailable. Client badge renders an explicit loading state instead of treating `stations: []` as a real AQI payload.
- GTFS memory: `stop_times.txt` is grouped by `trip_id`, so the loader streams one trip at a time and keeps only the longest trip per route. Avoid reintroducing a `Map<trip_id, stop_sequence[]>` for all 4.5M stop-time rows unless the file ordering changes.

## ui direction

- Mini Tokyo 3D inspiration: compact control rail, discoverable panels, dense map-first interface.
- Implemented local equivalents:
  - route search panel
  - zoom controls
  - north reset
  - fullscreen
  - visibility boost
  - eco mode visual toggle
  - layer panel
  - tracking help panel
  - info panel
  - hover tooltip
  - bottom telemetry strip
- Do not add unsupported controls that imply unavailable data, such as schedule playback or underground mode, unless they are clearly visual-only.

## design choices locked in

- Thin Node proxy; OTD and Mapbox keys never ship through server endpoints except the browser Mapbox token required by Mapbox GL.
- Mapbox dark style with 3D buildings.
- Always dark cinematic mode.
- Desktop-first. Mobile should load without crashing, but rich mobile interaction is not v1.
- No fake agency inference. Unknown remains unknown until OTD provides a reliable mapping.
