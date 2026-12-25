# 0245: The rest of Northeast Hopkins Court, rebuilt from photos

## Context

Decision 0244 finished the street's west corner. Further along, 2255 was still a made-up brick box, and SEL 2390, 2535, 2545 and the SEL Family Center still had their first models. All five were checked against photos and none matched: wrong heights, windows and colours, and no porches.

## Decision

Five models from one script, `hopkins_rest.py`, on top of `sel_kit.py`. As in 0244, photos were lined up with roof corners in the lidar survey's points, so walls, windows and paving could be measured from them. The photos are five from the Port of Whitman (four from 2025, one from 2021 or before) and two from SEL's news pages. They are never copied, no Google photos were used, and logos are left out.

- **2255 NE Hopkins Court** (1,662 triangles, 65 KB): one low storey under a teal-green gabled roof, blue-grey walls on a pale foot, a small porch, the red rails along its lot.
- **SEL 2390** (2,869, 89 KB): two white storeys with small windows, the west wall's middle standing forward.
- **SEL 2535** and **SEL 2545** (2,568, 87 KB and 2,448, 84 KB): white twins, mirrored, each with a porch across one south corner.
- **SEL Family Center** (3,296, 116 KB): pale corner blocks with blue walls between, two taller entrance towers, thin copper edges.

Each has a file in `src/sites/` for its walks, beds, drives and trees. The day care's play yards are a park in `src/parks/`, in place of the one big playground the map had. New settings:

- `leafy` for a site: surveyed trees marked evergreen that the photos show with leaves.
- `spruces` for a site's planted trees: how many of the last ones are spruces.
- Artificial grass (`turf`) and a `tyre` for parks.

**Estimated:**

- the north and east walls of all five, including the Family Center's east entrance and 2255's notch door;
- 2255's south wall behind its tree;
- the doors under the canopies of 2535 and 2545, their porches' posts and glass, and the low windows hidden by shrubs;
- what each play piece is, small plants, exact colours, and the number of red rails;
- three of the trees at 2535's west end and two by the Family Center's east lot, and the size of every young tree planted.

## Consequences

- The small building across the street from the Family Center still has its first model. In the 2025 photo it has a slanted roof.
- The marked spaces for disabled drivers, lamp posts and signs in these lots aren't drawn.
- White walls look a little greyer than in the photos, the same as at the west corner.
