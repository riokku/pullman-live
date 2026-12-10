# 0001: Data sources, and building the map ahead of time

## Context

Chris wants the map's layout and hills to match Pullman as closely as possible, live buses, and tappable stores, at little or no running cost, on phones.

## Decision

- **Hills:** USGS 3DEP 1-metre lidar (project WA_6County_A24, flown 2024), the most accurate public elevation data for Pullman. It's averaged to a 4 m grid; phones draw every third sample, computers every second. The grid is packed with a neighbour-prediction scheme (`tools/terrain-codec.mjs`) to about 1.2 MB compressed.
- **Streets, buildings, parks, shops:** OpenStreetMap, downloaded through its main API in tiles (the Overpass service was unreachable from our build environment). Buildings without a recorded height get a guess from their type and footprint size.
- **Buses:** Pullman Transit's GTFS schedule and GTFS Realtime vehicle positions, published by GMV Syncromatics at pullmanbusbeacon.com. The browser reads the live feed through our own server, because the feed doesn't allow other websites to read it directly. If the live feed is down, buses are placed where the timetable says they should be, and the status pill says so.
- **Area:** the box around every bus route, so buses never leave the map.
- All data is prepared by scripts in `tools/` and committed, so the site doesn't depend on those services at run time.

## Consequences

- The site is static files plus one small proxy: cheap to host, fast to load.
- Data must be refreshed by re-running the scripts (bus schedule each semester; OpenStreetMap occasionally).
- Tree positions and heights come from the 2024 lidar survey (see 0004); their species are not surveyed. Building heights are estimates where OpenStreetMap has none; landmarks will be hand-modelled later.
- We're confirming the bus feed's terms of use with the City of Pullman.
