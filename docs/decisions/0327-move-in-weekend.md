# 0327: Move-in weekend at the residence halls

## Context

Pullman's population jumps by thousands over one August weekend, and it's the day most WSU families first see the town. WSU's own pages give the shape of it: move-in is a Saturday and Sunday (August 15 and 16 in 2026), there are unloading zones in front of each hall, and volunteers in matching T-shirts check people in and help unload (https://housing.wsu.edu/move-in/, https://news.wsu.edu/announcements/volunteer-for-fall-2026-move%E2%80%91in/).

## Decision

- It's on by itself from 8 am to 5 pm on the Saturday between August 9 and 15, and the Sunday after. That gives WSU's dates in 2015, 2024 and 2026. It's in the What's on list with a button, and `?movein=on` or `=off` sets it on any date.
- Three halls have an unloading zone, on the map's own drives: Rogers, Northside and Stephenson North. Each has family vans, pickups and a rented truck, open and half empty, with things piled on the curb. Two have a welcome tent.
- People carry boxes in and come back empty-handed: a new `carry` way of moving in `crowd.ts`, for any event to use.
- The rules are in `src/moveIn.ts` and the drawing in `src/moveInPicture.ts`, as for graduation.

## Consequences

- Made up: how many families there are, the hours, where the tents stand, the crimson of the volunteers' shirts and the vehicles' colours. The rented trucks carry no company's name.
- If WSU changes which weekend it is, `moveInOn` and `moveInMorning` are the places to change.
- The same Saturday is often the Lentil Festival's. Both can be on, in different parts of town.
