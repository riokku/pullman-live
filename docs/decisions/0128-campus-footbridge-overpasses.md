# 0128: Campus footbridges raised over their streets

## Context

Bridge decks run in a straight slope from the ground at one end to the ground at the other
(decision 0029). That suits a creek, but four of WSU's walkways cross a street that sits at the
same level as the walks either side, so their decks lay flat on the road: the EME Building's sky
bridge over NE Spokane Street, the Gannon/Goldsworthy footbridge over Stadium Way by Neill Hall,
the French Administration Building's entrance walkway over Stadium Way, and the wide plaza bridge
from Beasley Coliseum over Stadium Way. Cars drove through them.

What we know of the real ones: WSU's library history describes French Ad's "long, swooping
concrete entrance ramp extending over Stadium Way", built in 1967; the Gannon/Goldsworthy bridge is
precast concrete, built in 1995 to replace a lower one that trucks kept hitting; WSU's 2025
Schweitzer notices call the EME crossing the Spokane Street pedestrian bridge or Sky Bridge. The
aerial view (looked at only, never shipped) shows Beasley's as a wide concrete deck with a planting
strip down the middle. No photo we may use was found, so the shapes follow the aerial view and the
lidar survey.

## Decision

- `src/overpasses.ts` finds where a footbridge crosses a minor or major street. Its deck clears
  the street by 4.9 m under the deck, about what a tall truck needs, out to 1.5 m past each kerb.
- An end within 5 m of a building stays level into it, entering an upper floor (EME, French Ad).
  Toward an open end the deck runs straight on to the ground there, never sloping down from the
  street more steeply than 1 in 10. An end still more than 0.3 m up gets a flight of concrete
  steps, carrying on the way the bridge runs, down to the ground.
- These are dressed as campus overpasses: a pale concrete walk on a slim girder, behind a low
  concrete kerb with slate steel pickets and a handrail. Piers stand just off each kerb, never in
  the street.
- OpenStreetMap maps Beasley's bridge as a ring of walks round its edges. A ring becomes one
  straight deck along its length, as wide as the ring plus a walk, with road bridge parapets.
- Footbridges already high over a street (the Riverwalk beside the Main Street bridge) and those
  over creeks are unchanged. Service lanes don't count as streets.
- Walkers follow the new deck heights and climb the steps.

## Consequences

- Traffic now drives under these four bridges, and the bridges look like the concrete walkways
  they are.
- Heights come from the rule, not from measured drawings. If a photo shows a real bridge's height
  or stairs differently, its end can be adjusted.
