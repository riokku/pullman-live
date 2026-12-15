# 0078: Picnic tables and fire pits

## Context

OpenStreetMap maps three picnic tables in the map's area (two at Mary's Park's playground and a metal one by the Zocholl Building), a picnic site mapped as an area off NE Morton Street, and two fire pits: a small square one on the Nature Trail (the Scouts' flag retirement fire pit) and a round one near Streit Residence Hall. The aerial photos show both fire pits and the picnic site's table pad; the tables at the playground are too small to make out. The map drew none of them.

## Decision

- **Read from the map.** `tools/fetch-map.mjs` keeps each picnic table (`m: 'm'` when it's mapped as metal), a table in the middle of each picnic site mapped as an area, and each fire pit, with its outline when it's mapped as an area.
- **Picnic tables.** `src/picnicTablesAndFirePits.ts` builds a storybook picnic table, 1.8 m long: a planked top on splayed A-frame legs, with a bench along each side joined to them. Wooden ones are a warm honey brown; the metal one is coated dark green. Each lines up with the nearest path or street within 15 m, and is stepped clear of streets and buildings.
- **Fire pits.** A ring of grey stones along the mapped outline (or a 1.5 m circle for a fire pit mapped as a point), with dark ash inside and three charred logs crossed in the middle. No fire is lit.
- **Solid.** Bushes stay off them, and in drive mode the car bumps into them.

## Consequences

- The mapped picnic spots and fire pits are where they are in real life; a fire pit is the size and shape OpenStreetMap gives it.
- Tables that aren't mapped aren't drawn, so most parks still have none.
- Which way a real table faces isn't mapped, so it may differ from the map's.
