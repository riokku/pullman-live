# 0275: Looser driving, nearer to GTA V

## Context

Chris asked for driving a bit more like Grand Theft Auto V, with less tight steering. Two things bothered them: a small tap turned the car too much, and the car turned too sharply, mostly at speed. The grip and the slides were fine. The change covers every vehicle, and the camera.

## Decision

- **Taps are gentler.** The wheel takes about 0.3 seconds to go right over in town, twice as long as before, and longer still at speed. It comes back to the middle quickly, so the car runs straight when you let go. Each vehicle has its own number, `steerSpeed`, in `src/drive/cars.ts`.
- **Corners are wider.** The steering softens sooner as you speed up, and the cars hold the road a little less hard. The taxi's tightest circle goes from 11.5 m to 13.8 m at 25 mph, and from 37 m to 45 m at 45 mph. At walking pace it barely changes, so parking still works.
- **Slides are the same.** A handbrake drift swings round as fast as before and straightens up as soon.
- **Vehicles keep their characters.** The hatchback is still the nimblest, the pickup swings widest of the everyday cars, and the tractor holds the road least. The bus only gets gentler taps and slightly wider slow turns, so its stops and scores still work.
- **The camera trails.** It swings round after the car rather than with it, so you see the car's side in a turn. The tighter the turn, the harder it chases, so it never falls far behind. It moves the same on a slow phone as on a fast computer (`src/drive/chaseCamera.ts`).

## Consequences

- Street corners want taking about 2 mph slower than before to stay in lane.
- Best times on the time trial, set with the old steering, stay as they are and may be a little harder to beat.
- These numbers were tuned by measuring and by scripted driving. How it feels under real thumbs is for Chris to judge, and each number can be nudged on its own.
