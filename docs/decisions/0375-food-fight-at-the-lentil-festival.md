# 0375: A food fight at the Lentil Festival

## Context

The food fight had four places: Main Street, Monroe Street, Harvest Hill and Bryan Hall's lawn. Chris agreed to a new one at a town event such as the National Lentil Festival, which really fills Reaney Park each August and is known for its giant vat of free lentil chili. Each place has one thing of its own that changes how you fight there.

## Decision

- The fifth place is the lawn below the 1915 bandstand at Reaney Park, 38 by 19 metres and rising gently to the bandstand. Nothing real stands on it: a test checks the town's tree survey.
- Its own thing is the vat. Anyone sent flying, sliding or charging into it is beaten at once, whatever they have left, and splashes those nearby off their feet.
- From the second wave it also boils over now and then. It rumbles for two seconds while circles on the grass show where six dollops of chili will land: one where you were, up to two on enemies, the rest anywhere, with room to stand between them. A dollop takes a heart from you, bowls enemies over, and leaves a puddle they skid in for four seconds.
- Puddles don't slow or hurt you. It's your party.
- Old Palouse is too big to go in, but a dollop on him counts.
- The waves are mostly Rolys, who charge in a straight line, so you can stand in front of the vat and step aside.
- The rules are in `src/invasion/vat.ts` and `fight.ts`, and the drawing in `vatPicture.ts`.

## Consequences

- The vat is copper, twice the size of the festival's own on the map, so it can be aimed at. Its look and the boiling over are made up.
- The festival's people and stalls on the map step aside while you fight, as everyone in town does.
- The cards for choosing a place are five across on a computer, and two, two and one on a phone. A sixth would need a new layout on phones.
