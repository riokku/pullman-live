# 0266: The street joins in

## Context

The combat plan's signature is the chain reaction: knock one enemy into others, and into boinging awnings, ringing lamp posts and exploding hay.

## Decision

- Anyone sent flying into something on the street sets it off. A Roly that rolls into a post or a bale by itself does too, so you can lure them.
- **Shop fronts** bounce them back at the nearest other enemy within 11 m. A beaten one with nobody left to hit just pops.
- **Posts** (lamp posts, trees and the bunting's poles) ring, dazing every enemy within 4 m for 1.4 seconds. The bunting's poles quiver.
- **Hay bales** burst, throwing every enemy within 3.2 m. They stack themselves again after 2.5 seconds.
- None of it hurts the hero, and nothing in the town is changed.
- The map's walls now say whether they're a post, so the rules don't need to know what's on Main Street. The numbers are at the top of `src/invasion/fight.ts`.

## Consequences

- Where you stand and which way you swing matters more, and fights finish a little sooner.
- Awnings and lamp posts don't visibly move, since they're part of the town's own shapes.
