# 0276: Something special in each place

## Context

The three places look different and have their own slopes and things to climb (decision 0272), but fights went much the same way in each. Chris agreed to give each one thing found nowhere else.

## Decision

- **Main Street: springy stalls.** Two market stalls with striped awnings. Jump on one and it throws you high enough to land as a cannonball. It throws enemies up too.
- **Monroe Street: a runaway hay wagon.** It comes down the hill at 13 m/s.
- **Harvest Hill: a combine harvester.** It crosses from either end, wide but slower (6.5 m/s).
- The wagon and the combine come every 13 to 24 seconds from the second wave on, aimed at where you are. A horn (a bell for the wagon) and a mark along the ground give 2 to 2.6 seconds' warning, plus the time it takes to reach you. That's always enough to walk clear, for either hero, and a test checks it.
- Anyone in the way is bowled aside. It costs you one heart, and usually finishes an enemy: leading a crowd in front of it is the clever move.
- They burst hay, set cheese wheels rolling, and keep to lanes clear of crates and parked wagons.
- The combine is made up, in no maker's colours.

A pretend player that steps aside won all 24 fights in each place with each hero, and was hit about as often as before.

## Consequences

- `runaway.ts` holds the rules for anything that comes right through, so another place can have its own.
- A new place needs a lane clear of anything solid; without one, nothing comes.
