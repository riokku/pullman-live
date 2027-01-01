# 0288: The game on the field

## Context

On game day the stands were full but the field was empty. Chris asked for lots of detail in all of game day.

## Decision

- **A made-up game, played by the rules.** `src/fieldPlay.ts` picks each play (a run, a pass or a missed pass) and works out the downs, turnovers and touchdowns, using the painted yard lines. It isn't the real score or the real plays: no live feed is used.
- **Dressed from WSU's own photos** (news.wsu.edu, 2025 and 2026): the Cougars in crimson (with white helmets at first; decision 0289 gives them crimson ones with the logo), and the band in black with a crimson and gray front and gray plumes. No logos were added at first; decision 0289 adds them.
- **The home bench is on the south side,** where WSU moved it in 2026.
- **The visitors are plain white and navy** whoever they are, so we don't copy another school's look.
- **Simple figures made in code,** not the town's people: nobody in town wears pads, and the field is mostly seen from the stands. They share the townspeople's joints, so they run, bend and fall the same way.

## Consequences

- The game only runs while the view is within 700 metres of the stadium.
- There's no scoreboard yet. The big screen still says GO COUGS.
- There are no kicks: a drive that runs out of downs just hands the ball over.
