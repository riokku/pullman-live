# 0036: Downtown's lamp posts

## Context

Chris asked for downtown to look the way it does since Main Street was rebuilt in 2024, down to the small details, and sent photos of the street. They show black lamp posts with a fluted foot and a frosted globe under a black cap. Each post carries a banner on two arms (a navy "Downtown Pullman" banner with a rising sun over green hills, or a teal "dine shop enjoy" one) and two hanging flower baskets in red, white and pink. Before this, the map showed only floating glows along Main after dark, as on every other main road. The aerial photo used for the street trees (0035) can't show where each post stands: the posts are thin, and the south sidewalk is in shade.

## Decision

- **Evenly spaced, both sidewalks.** `src/lampPosts.ts` puts a post about every 24 m along both sidewalks of Main from Grand Avenue to Spring Street, 0.8 m behind the curb, the south side's halfway between the north side's. A post moves up to 8 m along the street to keep at least 4 m from a street tree and 2 m clear of a crossing street; where no spot is clear, it's left out. The exact spots are approximate.
- **Built in code, storybook style.** The post, the banners and the baskets are chunky low-poly shapes with the painted light in their colours, like the street things in drive mode (0031). The two banners take turns along each sidewalk. The words on the banners are stripes, not real letters.
- **Lit at night.** The globes glow warm after dark, with a smaller glow round each, in place of the usual street lights along that stretch of Main.
- **Baskets in summer.** The baskets are shown in the map's summer (June to mid-September) and taken in for the rest of the year and whenever there's snow. Pullman's real dates for hanging and taking down the baskets weren't checked.

## Consequences

- Downtown Main has its lamp posts, banners and flowers by day, and a row of warm globes at night.
- In drive mode the posts are solid: the car bumps off them (decision 0047).
- Another banner design means adding a shape to `bannerShape`.
- Tested in `tests/lampPosts.test.ts`: on both sidewalks, behind the curb, clear of trees, crossing streets and buildings, banners towards the street, within the props budget, and the baskets in summer only.
