# 0314: Round the apartments

## Context

Nearly 700 of the map's buildings are apartments, and it's where most of Pullman's students live. Houses got things in their yards (decision 0296) and on their driveways (0312), but the apartments still stood in bare grass.

## Decision

`src/apartmentLife.ts` puts things on the grass round every apartment building, the same on every visit:

- **The useful:** dumpsters behind a board fence, banks of mailboxes, bike racks and dog-bag posts. Neighbouring buildings share them, and a dumpster always opens towards a lane its truck can use.
- **The fun:** a couch on the lawn, cornhole, hammocks, volleyball nets, barbecues and picnic tables, put away for the winter. In the snow, some of those places have a snowman.

They're drawn and knocked about by the yards' own code (`yardOrnaments.ts`), so they cost phones the same way: only what's within 260 m or less is drawn.

## Consequences

- All of it is made up. Where a real complex keeps its dumpsters or mailboxes isn't in the map data.
- There are no logos or names on anything.
