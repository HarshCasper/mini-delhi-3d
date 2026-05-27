# mini-delhi-3d

A real-time 3D visualization of Delhi's bus network using the OTD VehiclePositions feed.

Inspired by [mini-tokyo-3d](https://github.com/nagix/mini-tokyo-3d).

![screenshot placeholder](#)

## what you get

- ~3,000 live Delhi buses moving on a dark cinematic 3D map of NCR
- click any bus → camera follows it, side drawer shows live details
- followed bus gets road-snapped via Mapbox Directions; everyone else linear-interps
- agency toggles (DTC / DIMTS / Unknown), route search, "surprise me" random pick

## setup

```sh
cp .env.example .env
# fill in OTD_KEY (https://otd.delhi.gov.in) and MAPBOX_TOKEN
npm install
echo "VITE_MAPBOX_TOKEN=$MAPBOX_TOKEN" > client/.env.local
npm run dev
```

then open http://localhost:5173

## architecture

- **server/** — Node + TypeScript + Fastify proxy.
  Polls OTD every 30s, decodes GTFS-RT, filters bad data, derives bearing, enriches with agency from `routes.txt`, exposes `/vehicles` and `/snap`.
- **client/** — Vite + TypeScript. mapbox-gl-js + deck.gl `SimpleMeshLayer` renders buses as extruded boxes. Linear interpolation between pings; Mapbox Directions snap only for the followed bus.

## design notes

The OTD feed gives us positions and route IDs but no shapes, no TripUpdates, no current-stop, and only 27% of live routes have matching static metadata. See `NOTES.md` for the full design log.

## license

MIT.
