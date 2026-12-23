# 0228: City Hall rebuilt from photos

## Context

The city moved its offices into a former church on Southeast Crestview Street. The map still had a first model there: plain tan boxes with made-up windows, nothing like the real place.

## Decision

It's rebuilt the way the big shops were (decision 0221): a script in `docs/painting/` using `shop_kit.py`, with the outline and ground from the map data and lidar, and the rest matched by eye to photos that are never copied.

- **Pullman City Hall and the recreation center joined to it** (6,199 triangles, 206 KB, from 90 KB). From two photos of the south side: the blue brick gable with its tall narrow windows, round sign, 190 and A; the pale hall behind with its gently folded wall; the porch and deck on blue posts; the drive-through canopy; the flagpole, chargers and junipers. From the aerial view: every roof, the solar panels, the porch roof up the west side, the lower lot and its long wall, and the planted beds. Estimated: heights (scaled from the brick front's width), the hall's other sides, the doors under the canopy, and all of the recreation center's walls, doors and lettering, since no photo shows them.
- The drawing on the round sign is the city's own mark, so the sign has only its words, in plain letters.

## Consequences

- City Hall can be recognised from its lot and from the air, and its windows light at night.
- If a photo of the recreation center's front turns up, its walls should be checked against it.
- The Post Office, the school district's office, Living Faith Fellowship and the Latter-day Saints chapels keep their models for now: no usable photo of their walls was found, and the district's own picture of its office is a Street View capture, which our rules leave out. A few photos taken on the spot would be enough to do them.
