# 0067: Fire hydrants and post boxes

## Context

OpenStreetMap maps 80 fire hydrants and six post boxes in Pullman, and the map drew none of them. Chris asked for them as part of matching the small details of the real town.

## Decision

- **From OpenStreetMap.** `tools/fetch-map.mjs` stores each `emergency=fire_hydrant` node in `hydrants` and each `amenity=post_box` node in `postBoxes`. A post box from FedEx or UPS (by its brand or operator) gets `o: 'f'` or `o: 'u'`. The rest are the Postal Service's.
- **Yellow hydrants.** 17 of the 80 hydrants have a colour noted, and every one is yellow, so all of them are drawn yellow. Each is about 0.8 m tall: a round foot, a fat barrel with a band round its waist, a domed bonnet with a five-sided nut, two small hose outlets on its sides and a big one facing the street.
- **Post boxes.** The Postal Service's are blue, with a rounded top, on four short legs. The FedEx drop box is white with purple trim, and the UPS one is brown with gold trim, both on a plinth. Each is about 1.3 m tall, with a mail slot at the front. They have no logos.
- **Clear of the street, facing it.** Each stands where it is mapped, unless that's on a street or within 0.6 m of its edge. Then it steps straight back from the street until it's clear. One mapped inside a building looks for the nearest clear spot within 4 m, and is left out if there isn't one. One post box is mapped in the middle of a shop, so it is indoors and left out. Each turns its front, the big hose outlet or the mail slot, to the nearest street.
- **No bushes on top.** The lidar-survey bushes keep clear of them.
- **Solid in drive mode.** The car bumps off them, like the lamp posts and bike racks.

## Consequences

- 80 hydrants and five post boxes now stand where they really are.
- Hydrants with no colour noted are assumed yellow like the others. The hose outlets' cap colours aren't mapped, so they're drawn a darker yellow.
- A hydrant or post box added to OpenStreetMap appears on the next `fetch-map`.
