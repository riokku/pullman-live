# 0322: Daring driving

## Context

Driving felt the same whether you crept along or threaded the traffic. Chris asked for more fun behind the wheel.

## Decision

- Three things count: a close call (passing a made-up car with about a metre between you, at 25 mph or more), a slide (and a long slide), and a jump of 0.6 s or more. See `src/drive/daring.ts`.
- Moves less than 4 seconds apart make a run. They're worth $1, $2, then $3 each. After 4 quiet seconds the tips are yours; a knock loses the run.
- Tips count only with a passenger aboard, in the fares game. Free drive shows your longest run and pays nothing. The errands, the bus and the time trial reward careful or fast driving already, so they're left out.
- You can't farm it: the same car counts once in 8 seconds, and the next slide must be 60 m from the last.
- People out walking never count. The game shouldn't reward nearly hitting someone.
- It's a small plain sign rather than part of the panel, as your eyes are on the road.

## Consequences

- Fares scores can go a few dollars higher than before, so old best scores are a little easier to beat.
- Buses don't count as close calls: they're real ones, and best left alone.
- The distances and speeds were checked by driving the car from a script, not by hand. They may want adjusting once Chris has played it.
