# 0144: The Grocery Outlet and Harbor Freight building remade

## Context

On South Grand Avenue, one big store building holds Grocery Outlet at its north end and Harbor Freight Tools at its south end, with the parking lot along its west front. On the map it was a plain box. Its OpenStreetMap outline is a big square, about 82 m by 82 m, with a strip 4.4 m deep along most of its west front. The aerial view shows:

- a dark flat roof dotted with units;
- the strip along the west front showing pale, like a covered walk with its own roof;
- loading doors along the east side, where the ground is lower.

No photo of the building could be fetched from the sites this project can reach. Its look is read from the aerial view, the outline and how strip-mall stores like it are usually built.

## Decision

- **True shape, built from a script.** `docs/painting/grocery_outlet_harbor_freight.py` builds the building in Blender, straight in the map's frame. It builds:
  - tan block walls about 7 m tall, with a darker foot, pilasters and a pale cornice band, round a dark flat roof dotted with about 20 units;
  - the strip along the west front as a covered arcade with a pale roof, square piers on its outer edge, lights in its ceiling and the shop fronts behind them;
  - two entry towers rising to about 9.6 m over the arcade: Grocery Outlet's to the north with a green-blue board, and Harbor Freight's to the south with a red one. Each has its store's name in letters that light up at night, and glass doors and windows under it;
  - glass doors and a side door on the south side, on little concrete stoops where the ground falls away;
  - three loading docks with black bumpers in the low ground along the east side, and service doors on the east and north sides.

  It's about 1,600 triangles.
- **The signs, the arcade lights and some windows glow after dark.** They use the map's lamp material. About a quarter of the windows stay dark at night, chosen with a fixed seed.
- **Plain block letters**, as on the other built signs (decisions 0113, 0136).
- **The stores' own colours**, green-blue for Grocery Outlet and red for Harbor Freight, as plain coloured boards. No logos are drawn.

## Consequences

- The building now reads as two stores sharing one long front, each with its own entrance and sign, instead of a grey box.
- Without a photo, these are estimates: the wall colour, the arcade, the towers and where they stand, the doors and the docks. If photos turn up, the script can be changed and run again.
