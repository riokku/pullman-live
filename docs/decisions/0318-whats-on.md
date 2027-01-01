# 0318: One "What's on" button for the town's events

## Context

Game day, the market, the Fourth of July, the Lentil Festival and Halloween each had a button under the title. With five of them, the row ran far off the side of a phone's screen, and nothing said when each really happens.

## Decision

- One **🎉 What's on** button opens a list in the card. Each event has its own button, when it happens every year, and how soon that is ("In 5 days"). The next one comes first.
- While an event is on, for real or because you pressed it, the What's on button says so.
- On a phone, the card closes when you start an event, so you can see it.
- `src/whatsOn.ts` has the list and works out the dates from each event's own rules. `src/whatsOnCard.ts` shows it.

## Consequences

- A new event needs a line in `EVENTS` and a button in `index.html`, and no more room on the screen.
- Turning an event off takes one more tap than before.
- Football dates come from the season's list in `src/gameDay.ts`. With none left, the list just says home games are in the fall.

The market's button also sets a warm July afternoon now, and football's a fall one, unless it's really on today. Before, pressing either on a winter night showed it in the dark. Starting one event ends whichever was on. Each event also opens from its best side now: before, trees or roofs could be in the way.
