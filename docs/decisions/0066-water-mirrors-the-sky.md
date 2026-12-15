# 0066: Water mirrors the sky

## Context

Chris asked for the best three.js water for all the map's water: the river, creeks, ponds and swimming pools. He liked the look of Three.js Water Pro and said to use our own storybook water if that wasn't doable. The options were:

- **Three.js Water Pro.** A paid ocean kit with big waves, foam and buoyancy. It is built for three.js's WebGPU renderer, and the map draws with the WebGL one. It is made for open sea, not a narrow river running downhill. Its code is sold, so it can't go in this public repository.
- **three.js's own `Water` and `Water2`.** They draw the whole scene a second time, every frame, for the reflection. Water2 also draws it a third time to see through the water. That is heavy with a town this size, and people report big slowdowns on phones. Both need a flat sheet of water, and the river follows the ground downhill. The glassy, realistic look also doesn't match the storybook style.
- **three.js's newer `WaterMesh`.** It needs the WebGPU renderer.
- **Our own painted water, taught to catch the light.**

## Decision

We keep our own painted water and give the river, creeks, ponds and pools a shared way of catching the light (`src/waterLight.ts`):

- **Mirrored sky.** Looking straight down you see the water's own colour. Looking across it, more and more of the sky shows in it, as with real water (Schlick's approximation of the Fresnel effect). The mirrored sky uses the painted sky dome's colours, which change with the time of day and the weather (`DayNight` feeds them in). So the river turns pink at dusk, grey under cloud and dark at night.
- **Ripples.** Broad, soft ripples break up the reflection. On the river and creeks they drift downstream. They wander slowly on ponds and are calm and glassy on pools. They settle down far away, where they'd only flicker.
- **Sun sparkle.** Where the ripples catch the real sun there's a bright sparkle. It fades under cloud and is gone at night.
- **Shaded banks.** Near the river's banks the mirrored sky is darker, as the brush and banks would show in it.
- **Ice, snow and covers win.** Iced-over water, snow and pool covers don't mirror the sky.

## Consequences

- All the water belongs together and comes alive with the time of day, at almost no cost: nothing is drawn twice, so it stays smooth on phones.
- The water mirrors only the sky's colours, not the trees, buildings or bridges. Real reflections would need the scene drawn again for every patch of water.
- There are no waves, splashes or foam. Pullman's river and ponds are calm, so none were added.
