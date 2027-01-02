# 0345: More plain buildings, matched to photos

## Context

After decision 0343, several large buildings outside the centre were still plain boxes. Some were wrong as well: Franklin Elementary stood four storeys high when it has one.

## Decision

Each was identified, then modelled in Blender from the 2024 lidar survey (shape, heights, roofs) and real photos (walls, windows, doors, colours), with `docs/painting/big_plain_kit.py`. Lots, drives and walks the map lacked are in `src/sites/`, traced from aerial photos.

| Building | Photos used | Estimated |
| --- | --- | --- |
| Franklin Elementary | The school's own photo on the district's website (entrance, gable, sign); the architects' drawing of the new classrooms (Spokane Journal) | The playground side, the east side and the boxes on the roof |
| Coffee House Apartments, SE Latah Street | WSU's off-campus housing site | The back, the east end and how many garage doors there are |
| The Laurel Apartments, NW Turner Drive | WSU's off-campus housing site, all inside the court | All four outside walls, and where the stairs come out |
| Pullman Care (once Avalon Care Center), NW Deane Street | The home's photos on Seniorly | The east side of the north wing, its north end and the kitchen side |
| Pullman Condominiums, NW State Street (three buildings and their carports) | A Coldwell Banker listing, from the ground and a drone | The south-west building's faces (behind trees in every photo, so it repeats the building by the pool), the uphill sides, and the doors under the covered ways |

Signs are the real names in plain letters, with no logos.

## Left as they were

- The two long apartment buildings at the south end of the Palouse Trace drive, near NE Terre View Drive: the photos found for Palouse Trace and Terre View Apartments show other buildings.
- The M Apartments, SE Latah Street: only photos of the inside were found.

## Consequences

- Franklin Elementary is no longer among the buildings decision 0343 left out.
- The apartments' lowest floors stand in dug-out wells in places; the map's ground is smooth there, so shrubs cover most of them.
- A photo of any estimated side can correct that side alone: each place has its own script.
