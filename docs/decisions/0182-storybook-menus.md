# 0182: Storybook menus

## Context

The town is painted like a storybook (decision 0010), but the menus were still plain white pills in the computer's own font. Chris asked for a full design pass so the menus, cards and popups match, using his reference picture (a lamp-lit village at dusk) for the mood.

## Decision

The menus are made of the same things as the town:

- **Cards and panels are little houses:** cream plaster walls under a terracotta tiled roof. The wall scrolls; the roof and close button stay put.
- **Main buttons are painted shutters** (deep teal), and other buttons and chips are cream plaques. The one that's switched on is dark timber. Corners are slightly uneven, as if cut by hand.
- **Signs are timber:** the title, and the driving game's board and pedals.
- **Notes that float on their own are lanterns:** bus status, clock, tooltips and banners are dusk blue with an amber edge.
- **The start screen** is a painting of the hills at dusk while the town loads, which fades to the real town. A bus and a taxi are drawn in place of the emoji.
- **Lettering:** Sansita for titles and Alegreya Sans for everything else, both open licence and served from our own site.
- **Pictures are small SVGs** in `src/ui/`, painted by `tools/make-ui-art.mjs`. No photos, and nothing copied from the reference.

Colours and shadows are named once at the top of `src/style.css`. New menus should use those names.

Layout changes that came with it:

- Menu moved onto the title sign.
- On phones the action buttons are one row that scrolls sideways.
- On computers the clock moves aside for an open card.
- Speech bubbles stay inside the screen.

## Consequences

- About 120 KB of fonts to download once. Text shows in a standard font until they arrive.
- Bus route and shop category colours are unchanged, since they carry meaning.
- Emoji remain for passengers, the driving game's cars and a few list icons.
- The menus don't change with the town's day and night.
