# 0038: Road paint surveyed from aerial photos

## Context

The street lines (decision 0015) came from OpenStreetMap, which counts lanes but doesn't say what's painted between them or along the edges. So every main road and collector got a double yellow line, and only country main roads got white edge lines. Comparing the map with aerial photos at two spots on each of the 43 painted streets showed this was often wrong:

- Many roads have white edge lines we didn't draw: fog lines on Terre View, Davis Way, Old Wawawai Road, North Fairway, Stadium Way, Johnson Road, Main Street east of downtown and Grand Avenue outside town; bike lane lines on Bishop Boulevard, Grimes Way and Cougar Way.
- Quieter collectors have a single dashed yellow line (Hall Drive, Orchard Drive, West Main, Maiden Lane, Merman Drive, NW Stadium Way, Greyhound Way and Valley Road east of the apartments), or no lines at all (Spring, Park, Larry, Opal, B, Colorado, Guy, True and Whitman Streets, upper State Street, and the west ends of Greyhound Way and Valley Road).
- Davis Way is four lanes coming into town, where OpenStreetMap gives no lane count.

## Decision

- A table of surveyed street paint, `STREET_PAINT` in `src/roadPaint.ts`, as data: for each street by its OpenStreetMap name, optionally only the stretch in an east or south range, the centre line (`double`, `dashed` or `none`), the edge lines (`fog` 0.45 m in, or `bike` 1.5 m in) and, where needed, the lane count. The first entry that matches a stretch wins.
- `laneMarkings` reads the table. Streets not in it keep the old rule: a double yellow line, and fog lines on country main roads.
- One-way streets, turning lanes, crosswalks and stop lines are unchanged.

## Consequences

- The lines match the photos at the surveyed spots. Between them, a street is assumed to stay the same, which won't always hold: a centre line can turn from dashed to solid at a curve or a hill.
- The photos are small, so a faint or worn line may have been missed. Each row is easy to fix by hand.
- A street renamed in OpenStreetMap drops out of the table; a test checks that every entry still finds its street.
- `map.json` is unchanged.
