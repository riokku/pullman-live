# 0200: Curbs and painted asphalt for the parking lots

## Context

The parking lots (decision 0062) were much darker than the aisles through them, so the aisles looked like pale strips laid on top. Their texture repeated every 4 m, they stopped at the grass with no edge, and snow turned them one flat grey.

## Decision

- **Asphalt:** paved lots use a colour close to the side streets' and the streets' own stones, cracks and lines of tar (`PLACE_GRAIN` in `src/roads.ts`, from decision 0176), laid by place in town so nothing repeats. Soft oil marks are scattered over them. Gravel and concrete lots keep their textures.
- **Curbs:** `src/lotCurbs.ts` puts the streets' concrete curb (decision 0190) round every asphalt or concrete lot. It opens for aisles, streets, paths, buildings and the lot next door, and pieces under 5 m are left out.
- **Lots traced by hand** (`src/siteFixes.ts`) are marked `t` and keep only their real curbs.
- **Lines** are worn in places.
- **Snow** lies on the lots and their lines as it does on the sidewalks (decision 0135), with more left lying. The crumbs of snow on cleared paving now fade before they get as small as a pixel.

## Consequences

- The map doesn't say which lots have curbs, so these are a guess. So are the cracks and oil marks.
- About 58,000 triangles of curb, drawn in 500 m squares so those out of view are skipped.
- The curbs are only to look at: in the driving game the car drives over them without a bump.
- Tested in `tests/parkingLots.test.ts`.
