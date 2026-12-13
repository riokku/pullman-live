# 0015: Painted streets and their real markings

## Context

The streets were flat grey strips with one thin yellow line down the bigger roads, which didn't match the storybook look (decision 0010) or the real streets: Pullman's main roads have double yellow centre lines, the four- and five-lane stretches have lane lines and turning lanes, downtown and campus have painted crosswalks, and side streets have stop lines at their stop signs. OpenStreetMap records most of this: lane counts, one-way streets, crossings (with how they're painted) and stop signs.

## Decision

- **Data.** `tools/fetch-map.mjs` now also keeps, from the same OpenStreetMap download:
  - for each street, whether it's one way (`o`) and how many lanes it has (`l`), when tagged;
  - the painted crossings (`crossings`): bars for zebra, ladder and continental crossings and for marked crossings that don't say how; two lines for crossings tagged as lines; unmarked crossings are left out;
  - the stop signs (`stops`).
- **Markings** (`src/roadMarkings.ts`), in warm white and yellow road paint, a little worn:
  - Main roads and the bigger collector streets: a double yellow centre line. Where OpenStreetMap gives an odd number of lanes (three or five), a shared turning lane down the middle instead (solid yellow outside, dashed inside). White dashes (3 m of paint, 9 m gap, as in the US) between lanes going the same way.
  - One-way streets: white dashes between lanes, no yellow.
  - Country main roads with no sidewalk: a white line along each edge.
  - Streets of houses, alleys and car parks: no lines, as in Pullman.
  - Each mapped crosswalk across the street it's on: 0.6 m bars, 3 m deep, or two lines 3 m apart.
  - A stop line at each stop sign: across the lane heading into the junction (the whole street if it's one way), 1.5 m short of the street it meets.
  - Bridges get only their whole-length lines: a bridge is drawn as one straight slope, which a short dash can't follow.
- **Painted asphalt.** The streets keep their warm greys, now painted in a shader: broad warm and cool patches, brush strokes along the street, lighter tracks worn by tyres, a cooler gutter along each edge and the odd darker mended patch. The fine strokes fade out far off, like the buildings' brushwork.

## Consequences

- The streets look like the real ones from above: which roads have centre lines, where the turning lanes, crosswalks and stop lines are.
- Markings follow OpenStreetMap, so they're only as good as its tags: a street with no lane count is drawn with two lanes, and crosswalks or stop signs that aren't mapped aren't painted.
- `map.json` grows by about 10 KB.
