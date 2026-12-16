# 0098: Terrell Library remade from photos

## Context

Terrell Library was painted in an early batch from a rough block model: a low box with two small glass pyramids on its roof and a wall of windows facing Martin Stadium. WSU's photos, an aerial view and the 2024 lidar survey show the real building. It opened in 1994 and lies almost wholly under the ground. Its roof is a raised plaza on the campus hill, about 4.5 m above Glenn Terrell Mall on its south side and about 20 m above the stadium's field on its north-east side. The plaza has lawns crossed by paths, with the glass cone skylight and its white cap in a round paved circle. Along the mall, a curved wall of dark polished granite holds the glass entrance, with TERRELL LIBRARY in silver letters and lanterns on granite blocks in front. After the Elson S. Floyd Cultural Center (decision 0097), it was the next landmark with good photos to rebuild.

## Decision

- **True shape, built from a script.** `docs/painting/terrell_library.py` builds the library in Blender, straight in the map's frame on the OpenStreetMap outline. It builds:
  - the roof plaza at the survey's height, 19.7 m above where the map seats it. Its lawns and paths come from the aerial view: the long walk along the stadium side, the diagonal path, the paths to the cone, the walks by Holland Library and on the east side, and the loop at the north end with its three lawn strips;
  - the glass cone: twenty glass facets in seven rows with white frames, under a white cap, on two granite rings in a circle of rosy paving;
  - the curved granite wall along the mall, set 2.5 m inside the outline where the survey finds it. It has three glass bays at its foot (the doors in the middle), TERRELL LIBRARY above the doors, and three lanterns on granite blocks in front;
  - brick walls under a granite coping everywhere else, down to the ground, with a pale granite band and brick pilasters on the tall wall facing the stadium. A low granite parapet runs round the plaza;
  - four long planters and seven small ones with shrubs, and seventeen white lamp posts where the survey finds them.

  It's about 4,200 triangles.
- **The letters are built from small flat pieces**, so no picture is needed and the shared painted sheet keeps its room. They and the lanterns glow at night, and so does the cone, as in the photos.
- **Some windows stay dark at night.** About a quarter of the side glass bays, chosen with a fixed seed. The doors and the cone always glow.

## Consequences

- The library now looks like the real one: a lawn roof with its glass cone, and the granite entrance wall on the mall.
- The photos show the mall side and the plaza. The brick on the walls facing the stadium and the north is an estimate, taken from the brick beside the entrance. The earlier model's wall of windows facing the stadium is gone.
- The real lettering is a serif face. Ours is the block letters used on the other signs.
- The survey shows a tall roof inside the outline's west edge. It belongs to Holland Library next door, so the plaza runs flat there.
