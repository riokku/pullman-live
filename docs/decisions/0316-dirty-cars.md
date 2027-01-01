# 0316: Cars get dirty, and there's a car wash

## Context

Driving off the road in the Palouse's fields threw up dust, but the car stayed spotless. The Sunset Mart model already had the store's small car-wash building (decision 0161), empty, with bushes growing in both ends.

## Decision

- `src/drive/grime.ts` holds the rules. A dry field makes a car filthy in about 20 seconds at speed, wet ground in about 10. Rainy and snowy roads take a minute or two, and a dry road about ten minutes. The color follows the weather: pale dust, brown mud or gray winter grit, with the newest on top.
- `src/drive/grimePaint.ts` shows it in the car's own paint: a coat from the sills up, with spatters above. The windows stay clear, and it never affects how the car drives.
- The car wash is the real store's. `src/drive/carWash.ts` adds turning brushes, a sign and suds, and driving through at a walking or jogging pace cleans the car. Its walls are solid, and the bushes in the way are gone.
- Changing car gives you a clean one.

## Consequences

- The brushes, sign and colors inside are made up. Where the building stands was already a reading of the aerial view.
- It's the only car wash in the game. OpenStreetMap's list couldn't be reached to look for others, which could be added the same way.
- The bus on its route stays clean, as it wears a painting rather than plain paint, and it's too big for this car wash.
