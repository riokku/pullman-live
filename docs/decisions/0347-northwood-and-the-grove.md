# 0347: Northwood Manor and The Grove, matched to photos

**Context.** Northwood Manor (Apartments A to E, on Northeast Northwood Drive) and The Grove at Pullman (nine apartment buildings and a clubhouse off Terre View Drive) were plain blocks put together by rule, with invented colours, roofs and balconies, and The Grove had no lots or walks. They carry on from decision 0342.

**Decision.** All 15 buildings are modelled from their real look with `docs/painting/apartment_kit.py`, one script for each complex. Outlines, roofs, heights and ground come from the 2024 lidar survey's own points. Walls, windows, doors, balconies and colours come from photos, which were looked at and never copied.

| Building | Triangles | Compared with | Estimated |
| --- | --- | --- | --- |
| Northwood Manor A | 2,608 | sale brochure photos from the air and from the parking | end walls |
| Northwood Manor B and C | 2,180 and 824 | brochure photo from the air, showing their parking sides | south sides and ends, which follow the plan |
| Northwood Manor D | 2,074 | brochure photo from the air | east side, which follows the plan |
| Northwood Manor E | 2,176 | brochure photo from the air, over the parking | the garden shed's door, end walls |
| The Grove, short buildings (five) | 1,244 each | rental listing photos, from the pool and from the air | sides no photo shows, which follow the plan; the insides of the stairs |
| The Grove, long buildings (four) | 2,248 each | the same | the same |
| The Grove, clubhouse, with the pool's shelter, fence and loungers | 2,470 | listing photos of the front, the pool side and the east porches | the west porches, seen only from the air |

- With Northwood A stand the carved sign, and the brown fence round the reedy hollow.
- The Grove's lots, walks, basketball court, volleyball sand and pool terrace are in `src/sites/the-grove.ts`, traced over an aerial photo. Northwood's short walks to its doors are in `src/sites/northwood-manor.ts`.
- The Grove's building numbers aren't on any photo, so its buildings have no names on the map.

**Consequences.**

- The map draws shingles itself, measured down from each roof's ridge (`src/roofTiles.ts`). `apartment_kit.py` now gives it that. The models of decision 0342 were built before this, so their roofs are still a plain colour until they are rebuilt.
- Timberline on the Green, next door to The Grove, is a complex of its own and comes later.
