# 0365: WSU's greenhouses, baseball clubhouse, cattle lab and stores, and Unify Family Dental

## Context

The next largest buildings without a model are mostly WSU's. Several showed as brick or stone office blocks; they are a clubhouse, a barn, a warehouse and a dentist's.

## Decision

A building is made only with a sure name and a photo of its outside. WSU's parking map gives the names. Six models are made in Blender from the 2024 lidar survey (shape, heights, roofs) and the photos, with `docs/painting/big_plain_kit.py`. Yards and walks the map lacks are in `src/sites/`, traced from aerial photos.

| Building | Photos used | Estimated |
| --- | --- | --- |
| Plant sciences greenhouses, Grimes Way: the west and the east group | Three from Observatory Hill, September 2018 (WSU Buildings and Landscapes, WSU Libraries) | The headhouses' north side; doors hidden by trees |
| Cougar Baseball clubhouse and the Bailey-Brayton Field gateway | Four in e-architect's article on the finished building | The long street side past the front doors; the north end |
| Cattle Feeding Laboratory, Grimes Way | The street side, from Animal Sciences' page; its sister barn, 2018, for the open side | The barn's far end and open side; the wing's back; the shape of the feed bins |
| University Stores, Dairy Road | The dock side, from WSU Facilities' page for delivery drivers | The other three sides |
| Unify Family Dental, 1095 SE Bishop Boulevard | Five from its letting listing and flyer, and the flyer's floor plan | The street side and the back |

WSU's emblems on the baseball gates and pier, the gas company's name on the stores' tank and the dentist's emblem are left off. Name signs are plain letters.

## Left as they were

- Bailey-Brayton's grandstand (tagged as a stadium) already has its own shape (decision 0027).
- No photo of the outside found: the vet school's large horse barn by Grimes Way, the Carver Farm barns, the covered reservoir by the observatory, and the long greenhouse by Cooper Publications. WSU's news has a photo of a horse barn, but its steep roof and open lean-to don't match the survey of this one.
- The block at the top of Observatory Hill is WSU's old East Reservoir, out of use since 2018. The aerial photo shows bare ground, but the map still draws a building there.

## Consequences

- The four buildings above still show as plain blocks.
- A photo of any estimated side can correct that side alone: each place has its own script.
