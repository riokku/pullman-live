# 0270: Nobody's let in until it's all there

## Context

Since decision 0207 the way in opens "when the town is ready", but that meant ready to be looked at. The paths, parking lots, parks, people, parked cars and landmarks were still added one per frame afterwards, so the first view came sooner. As the town grew, that stopped being a detail. Chris: the hero choice and the map "appear playable before all the models have loaded so the user is kind of stuck and it feels laggy."

Measured on a desktop computer, with nothing stored from an earlier visit:

| Way in | It said it was ready | It could be used | Longest freeze meanwhile |
| --- | --- | --- | --- |
| Start screen | 18 s | 33 s | 3.4 s |
| `#drive` | 20 s | 42 s | 8.4 s |
| `#invasion` | 19 s (the map, with no way to play) | 35 s | 15.3 s |

Most of the freezing was the graphics card's shaders being made one after another, as each piece turned up.

## Decision

- **The loading screen stays until the whole town is there** and has been drawn a few times behind it: every piece, the landmarks, the trees' models, the street names and the buses.
- **Going into a game covers the town again** ("Starting the car…", "Setting up Main Street…") until that can be played too (`src/comeIn.ts`).
- **The bar fills up.** The wait is longer than 0207 had in mind, and the steps now take much the same share of it each time. The shares are rough.
- **Shaders are made all at once**, off the main thread where the browser can, and while the town is still being built. The headlights' beam and the fight's backdrop each need their own version of nearly all of them: they're made along with the rest when a link goes straight into the game, and otherwise once it's chosen. (Making them while the start screen was up froze that for four seconds.)
- **The town isn't drawn behind the start screen**, which hides it anyway.
- **A poor connection doesn't lock anyone out.** Nothing is waited for longer than 30 seconds, and a file that fails is left out, as before. Anything late appears when it comes.

## Consequences

- The loading screen is up for longer than it was (about 30 seconds on that computer), but nothing freezes afterwards, and the wait until it can really be used is a little shorter.
- Anything new added to the town belongs in `pieces` in `src/main.ts`, or in `arriving` if it's downloaded. Each makes everyone's wait longer.
- Most of what's left is working the town out afresh on every visit. Working more of it out ahead of time, as files to download, is the way to a much shorter wait.
