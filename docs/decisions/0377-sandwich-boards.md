# 0377: Sandwich boards and café tables on Main Street

## Context

Chris asked for the small details that stop downtown looking bare. Since the 2024 rebuild Main Street's sidewalks are wide, and on the map they had benches, lamp posts and trees but nothing that belonged to the shops.

## Decision

- **Eleven chalk boards,** each outside a real shop or restaurant on the map: one word for what it sells and a chalk drawing. They stand in line with the trees and lamp posts, out of people's way.
- **Out while the shop's open.** They follow the same opening hours as the shop's card. Where the map has no hours, a usual day is assumed.
- **Café tables,** two each outside Pups & Cups, Neill's Coffee, Sugar Babe Bakery and Nayarit, against the wall and clear of the doors. They're put away in winter and when it snows. Three customers sit at each café's while it's open.
- **All of it clears out for a food fight,** because one of the fights is on these sidewalks.
- **Driving into a board knocks it over.** It's stood up again 25 seconds later. Tables are solid, as benches are.
- The rules and the drawing are in `src/sandwichBoards.ts`.

## Consequences

- The boards and tables are made up. No shop's own sign, menu or prices are copied, and we don't know which shops really put any out.
- A shop that closes or moves needs its line taken out of the list; a test fails if its name leaves the map.
