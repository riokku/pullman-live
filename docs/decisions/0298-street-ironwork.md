# 0298: Manhole covers, storm drains and mended asphalt

## Context

Close up, the streets were long stretches of plain asphalt with a few painted cracks.

## Decision

`src/streetIronwork.ts` sets three things into them: manhole covers in the lanes, storm drains against both curbs, and darker patches where the street has been dug up and mended. They're about 60 to 95 m apart, clear of the junctions' crosswalks.

They lie on the street's surface as it's drawn (`RoadTops`), tilted with it, and are left out where the street bends too sharply up or down for something flat. They're small shapes drawn a block at a time, only within about 300 m, and snow covers them.

## Consequences

- They're made up: no free map has them. They say nothing about the real drains.
- They're flat, so cars drive straight over them.
