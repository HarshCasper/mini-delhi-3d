# project notes

just dumping things i need to remember while building.

## route join rate

- realtime feed: 1071 unique route_ids
- static routes.txt: 2403
- overlap: 291 (~27%)
- remaining 73% live routes have no static metadata — display as "Route {id}" gray

## the otd feed

- endpoint: `https://otd.delhi.gov.in/api/realtime/VehiclePositions.pb?key=<KEY>`
- format: gtfs-realtime protobuf
- ~3000 entities per snapshot
- every entity has lat/lon/speed/timestamp/trip.route_id
- **no bearing** — have to derive it
- **no current_stop_sequence** — drawer can't show "next stop"
- every trip is `schedule_relationship: ADDED` — basically treat realtime as ground truth

## static gtfs

- bundle has no shapes.txt (the column exists in trips.txt but is empty)
- only ~27% of live route_ids match static route_ids — numbering changed between 2024 export and now
- v1 plan: skip static gtfs entirely except `routes.txt` for the agency color mapping

## snap upgrade

- only the *currently followed* bus gets road-snapped via /snap → mapbox directions
- result is the trail polyline rendered in cyan
- everyone else stays linear-interp; cost stays near zero
- proxy LRU-caches snaps by rounded coords

## follow mode

- click any bus -> camera locks
- ESC or click outside -> camera releases, returns to default
- camera bearing is smoothed (shortest-arc lerp) to kill jitter from ping-derived bearing
- followed-bus position can use snap geometry; everyone else stays linear

## freshness rules

- fresh: age <= 60s
- stale: 60s < age <= 300s — fade alpha + desaturate toward gray, shrink
- ghost: age > 300s — server purges
- both client and server agree on these thresholds via CFG

## rendering

- deck.gl SimpleMeshLayer with one luma CubeGeometry, 28x10x10m
- one layer instance, ~3000 vehicles
- render loop driven by requestAnimationFrame
- interpolation in store.ts; positions come from snapshotForRender(now)
- extra layers (trail, route lines) inject via setExtraLayers()

## bearing strategy

- per-vehicle rolling buffer of last 5 pings
- bearing = vector mean of pairwise bearings (smooths jitter at low speed)
- vehicle at rest holds last known bearing (no recompute)

## design choices locked in

- thin node proxy, key never ships to browser
- mapbox dark + 3d buildings, buses float above building tops
- linear interp between pings for the crowd, mapbox directions snap only for the followed bus
- 5min ghost dropout
- desktop-first, mobile "don't crash"
