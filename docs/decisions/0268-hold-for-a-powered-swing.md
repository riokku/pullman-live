# 0268: Hold for a powered swing

## Context

A short click often gave two swings, because holding the button repeated the swing. Chris asked for one swing while holding, or a powered-up one.

## Decision

- Every click gives one swing, at once. Three clicks in a row still end in the big third swing.
- Keep holding after a swing and the hero winds up for 0.7 seconds, shuffling at just under half speed. The ladle or bale swells, then rings and twinkles when it's full. It keeps until you let go.
- Letting go early does nothing. A dash or a jump drops it, and so does being knocked.
- **The Cook** spins four times with a giant ladle, 3.3 m all round, and can be steered.
- **The Farmer** hits a home run: 3.8 m in front only, but it sends them much further, into the shops, posts and hay.
- It's the same on every device: the mouse, J, a controller's button and the phone's Bonk button.
- The numbers are at the top of `src/invasion/heroes.ts`.

## Consequences

- Holding the button no longer repeats swings, so clicking quickly matters more.
- The powered swing costs time, not a wait afterwards, so it can be used as often as there's room for it.
