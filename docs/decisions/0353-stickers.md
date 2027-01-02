# 0353: Stickers in the scrapbook

## Context

Chris wanted a reason to come back: best scores and things to collect. Every driving game already kept your best in the browser, but each showed it only while you were playing it.

## Decision

- **One place for both:** the scrapbook gets a page of stickers beside the golden lentils. Each sticker is a job, with your best next to it, so the page is the list of best scores too.
- **Two steps:** do a job well for the sticker, and superbly for a gold edge. For an errand that's two stars and three. The others have their own marks, at the top of `src/drive/stickers.ts`.
- **Worked out, not counted:** a sticker comes from the best score the game already keeps, so what someone did before today counts. A new errand gets its sticker without more code.
- **A sticker stays:** hiding the golden lentils again doesn't take theirs away.
- **No sharing and no league table.** Bests stay in the browser, as they always have.

## Consequences

- The marks for a shift ($50 and $120), a lap (1:30 and 1:10) and a bus trip are first guesses, to be changed once people have played.
- Clearing the browser's data, or playing on another device, starts an empty book.
- The food fight had no stickers at first. It does now: see decision 0376.
