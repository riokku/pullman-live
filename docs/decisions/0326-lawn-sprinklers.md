# 0326: Lawn sprinklers that keep Pullman's watering rules

## Context

Summer yards were furnished but still. Sprinklers are the sound and sight of a Palouse summer, and Pullman, which drinks from one shrinking aquifer, has its own rules for them (City Code chapter 10B; https://www.pullman-wa.gov/news_detail_T18_R168.php): June 1 to September 30, before 10 am and after 6 pm, on days set by even or odd house numbers. The city counts running through the sprinkler as play, which is allowed at any time.

## Decision

- About a third of houses have a sprinkler, on clear grass in the front yard (`src/sprinklers.ts`). Which ones is made up.
- Even numbers water on Tuesday, Thursday and Saturday; odd ones on Wednesday, Friday and Sunday; nobody on Monday. They run from 5 to 10 am and 6 to 10 pm, in the map's summer, when it's dry.
- The map has no house numbers, so a house's side comes from which way its front door faces. Houses facing each other across a street water on different days.
- From noon to 6 pm children play in 18 of them, any day.
- The water is one shape drawn many times and turned by the graphics card; only the nearest 140 are drawn, and children only within 220 m.
- Driving through one rinses a dirty car, more slowly than the car wash.

## Consequences

- On a summer Monday, or in the middle of the day, only the children's sprinklers run. That's the rule, not a fault.
- If the city changes its rules, `watering` is the one place to change.
- If house numbers are ever added to the map data, `side` should come from them.
