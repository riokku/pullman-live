# 0277: Old Palouse, the boss

## Context

The combat plan always had a boss: a walking wheat hill. With three places to fight in, each needed a proper ending.

## Decision

- **He comes last, in every place.** After the fourth wave you get all your hearts back, then he jumps in over the bales.
- **Three moves, each with a big wind-up and a way out.** He stomps, sending a ring along the ground to jump. He flops on his belly where a mark shows, so step aside. He sneezes out three Rolys, which you can bat back at him.
- **After a flop he's stuck on his front for three seconds,** and feels everything twice as much. That's the moment to go for.
- **He gets crosser at each third of his health:** quicker, with one more stomp in a row.
- **The place helps.** Rolys knocked into him, cheese wheels, and above all the runaway wagon and the combine hurt him more than a bonk. Standing on something high doesn't keep you safe.
- **Sitting down doesn't cost you everything.** He comes back at the last third you reached, as crossly as he left.
- He's built in code, like the hay and wagons, from the crops, barns and turned earth of the hills around town. No people or real farms are pictured.

A pretend player won all 24 fights with each hero in each place. He took 33 to 39 seconds and three to four hearts, and made it sit down in about one fight in four.

## Consequences

- `boss.ts` holds his rules and `bossPicture.ts` draws him. Anything new that pushes or throws enemies must leave him standing.
- His health is one number (`PALOUSE.hearts`), if he turns out too tough or too easy for real players.
