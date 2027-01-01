# 0273: A sturdier Farmer

## Context

The Farmer is slow, so they're hit about twice as often as the Cook. With the tougher waves of decision 0272 a pretend player sat down once in every fight on Harvest Hill.

## Decision

- The Farmer has **six hearts**; the Cook keeps five.
- A knock in the middle of a swing, slam or whirlwind still costs a heart, but **doesn't stop it** or push them back. The Cook is still knocked back.

The same pretend player, 24 fights each, before and after:

| | Hits a fight | Times sat down a fight |
| --- | --- | --- |
| Main Street | 5.2, now 5.4 | 0.1, now 0.1 |
| Monroe Street | 5.6, now 5.5 | 0.3, now 0.1 |
| Harvest Hill | 9.6, now 7.6 | 1.0, now 0.4 |

## Consequences

- The Farmer is still hit more often than the Cook, but can stand and trade blows, which suits them.
- Hearts are set for each hero in `heroes.ts`, so a new hero can have their own number.
