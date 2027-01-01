# 0303: Sledding at Sunnyside Park

**Context.** Snow made the town white but nobody played in it. Chris asked for children sledding on a snowy hill.

**Decision.** When there's snow, ten people sled on the big hill on the south side of Sunnyside Park, between 9 am and 5 pm.

- The place is real. The Lewiston Tribune's pictures of a [snow day in February 2025](https://lmtribune.com/the-scoop/snow-day-18714497) show families sledding at Sunnyside Park, and students on Thompson Flats, on campus. We couldn't find out exactly where Thompson Flats is, so it's left out rather than guessed.
- The hill is the lidar's own: five runs of 46 m, side by side, dropping about one metre in every six. Each was chosen clear of trees, paths and water, and a test checks that they still are.
- `src/sledding.ts` lets the slope do the work: a sled speeds up where the hill is steep, slows in the flat and stops. Then they cheer, and walk back up beside the run with the sled behind them.
- They're the townspeople in their winter clothes (decision 0302), on wooden sleds, saucers and toboggans. One goes head first. One run has a jump, as in the Tribune's picture.
- They jump clear of the car you drive by the same rules as everyone else (decision 0033), and are put away during the invasion game.

**Consequences.**

- Everyone is drawn only within 800 m of the camera, and six people with sleds come out on phones instead of ten.
- If a later map edit puts a tree or a path on the hill, the test fails, so the runs can be moved.
