# 0363: Timberline on the Green, Aspen Village and Maple Valley, matched to photos

**Context.** Three more apartment complexes near Terre View Drive were plain blocks put together by rule, with invented colours, roofs and balconies, and no parking lots. They carry on from decisions 0342 and 0347.

**Decision.** 44 buildings are modelled with `docs/painting/apartment_kit.py`. Roofs, heights and ground come from the 2024 lidar survey's own points: each complex repeats a few plans, so one plan is fitted to every building's own spot, turn and ridge. Walls, windows, balconies and colours come from listing photos, which were looked at and never copied.

| Buildings | Triangles | Compared with | Estimated |
| --- | --- | --- | --- |
| Timberline on the Green, the 17 between Terre View Drive and Merman Drive | 646 (two floors) to 1,996 (two blocks) | its look: photos of the same complex's buildings across Terre View Drive. These buildings: only glimpses through the windows of their flats and clubhouse (white gable ends, slate blue walls, white rails, red balcony edges) | which parts of each are blue, the windows' places, the stair halls' doors and windows |
| Aspen Village A to O | 1,570 to 1,860 | two photos of its buildings from near the ground, one from a balcony | sides no photo shows, which follow the plan; M's paler roof, seen only from the air |
| Maple Valley A to F, Q, S to W | 1,586 to 1,998 | photos of W, F and a building marked I from the front, and of the complex from above | the same; the door of the sheds by Q and S |

- Aspen Village and Maple Valley are one family in three sizes, so one script, `aspen_maple.py`, builds both.
- The photos show a green letter on three of the buildings. The others have theirs in the same kind of place.
- The lots, and Timberline's walks, are in `src/sites/`, traced over an aerial photo.

**Consequences.**

- Decision 0366 adds the leasing offices and Timberline's buildings across Terre View Drive, and builds these 17 again after a check against their photos (now 672 to 2,084 triangles).
- Timberline's clubhouse stays as it was: no photo shows its outside. So do the two leasing offices of Aspen Village and Maple Valley, and the carports.
- Timberline's buildings across Terre View Drive, which the clear photos show, come later.
- Each building is its own landmark. Together they add about 2.9 MB to the download.
- The Flats and Birch Hills were built again with the shingles of decision 0347, and Birch Hills with cooler grey roofs.
