# 0021: The unlabelled buildings, checked by eye

## Context

After the house, apartment, outbuilding and shop kits (decisions 0012, 0013 and 0017 to 0019), about
110 buildings were still plain blocks. OpenStreetMap tags almost all of them only `building=yes`, and
most stand out in the country or on the edge of town, where the map can't guess from the
neighbourhood whether one is a farmhouse, a machine shed or a shop. A size rule would get many wrong:
a 300 m² building out there is as likely to be a big house as a steel shop.

## Decision

- Each of them was looked at in aerial photos and given the tag OpenStreetMap would have:
  32 houses, 24 townhouse rows (`apartments`), 18 steel barns and workshops (`farm_auxiliary`),
  4 red barns (`barn`), 14 small sheds and huts (`shed`), 7 small shops (`retail`) and 12 offices,
  clinics and service buildings (`commercial`).
- The list lives in `src/buildingSurvey.ts`: each building is found by the middle of its outline, and
  its tag is filled in as soon as the map data loads, so the kits, holiday lights and everything
  else see it like any other tag.
- The round water tank by the water tower (`storage_tank`) gets its own shape in the outbuilding
  kit: concrete walls, a darker rim and a low tan dome.
- The photos are only looked at, never traced or shipped.

## Consequences

- No plain blocks are left except the grandstand at the baseball field, which is a stand, not a
  building, and waits for its own model.
- The list is tied to today's outlines: if OpenStreetMap moves or retags one of these buildings, it
  simply drops back to whatever its new tag says. Better tags in OpenStreetMap itself would make the
  list unnecessary.
