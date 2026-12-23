# 0182: Storybook menus

## Context

The town is painted like a storybook (decision 0010), but the menus were still plain white pills in the computer's own font. Chris asked for a full design pass to match his reference picture, a lamplit village on a deep blue evening. A first, flatter version wasn't close enough, so Chris picked this one from a mockup.

## Decision

The menus are made of the same things as the town, seen by lamplight:

- **Cards and panels are little houses:** plaster walls in a timber frame, on stone, under a shingle roof, with a lantern and flowers. The wall scrolls; the roof and close button stay put. Phones get a lower roof and no lantern.
- **Buttons are painted planks:** teal for the main one, brown for the rest, amber for whatever is switched on or needs attention, red to stop, green to go. Pale and amber wood take dark lettering.
- **Small controls:** tabs and small buttons are pale planks, amber when chosen; boxes you type in are recesses in the timber; stops you can choose are paper labels on brass tacks.
- **The speed dial** is a brass and timber instrument with a lantern glow.
- **Signs are boards held with iron:** the title, and the driving game's board.
- **Notes that float on their own** (bus status, clock, tooltips, banners) are night-blue planks.
- **The start screen** (now game night at the stadium: decision 0209) is a picture of the town at night, which fades to the real town as you go in. A picture is there while the town loads, and is easier on phones than the live town.
- **Icons** are our own painted set, on one small sheet (`src/ui/icons.webp`). The code still writes a plain symbol where an icon goes, and `src/icons.ts` shows the picture there.
- **Lettering:** Sansita for titles and Alegreya Sans for everything else, both open licence and served from our own site.

The pieces are pictures in `src/ui/`, drawn from small lit 3D models by `tools/menu-art/` using the town's own painted sheet, bus and taxi. They stretch to fit any size of card (CSS `border-image`), so the menus add no 3D work while the map runs. `night.webp` is a capture of the map itself in summer, with pins, labels and route lines hidden. Nothing is copied from the reference.

The marks on the live map follow suit. Arrival tags are wooden tags with the route's own colour on the face, a saved stop's star is carved and gilded, and a tapped building gets glowing edges and a warm wash from the ground up, so its own painting still shows. These three are drawn in code (`src/transit/mapMarks.ts`, `src/buildingGlow.ts`).

Colours and planks are named once at the top of `src/style.css`. New menus should use those names.

Layout changes that came with it:

- Menu moved onto the title sign.
- On phones the action buttons are one row that scrolls sideways.
- On computers the clock moves aside for an open card.
- Speech bubbles stay inside the screen.

## Consequences

- About 400 KB of pictures and 120 KB of fonts to download once. Text shows in a standard font until they arrive.
- The app icon and the link picture are put together from the same pieces (`tools/menu-art/share.html`).
- Bus route and shop category colours are unchanged, since they carry meaning.
- Emoji remain only in what people in the town say (`src/drive/chatter.ts`): that's how those characters talk.
- A new icon needs a drawing in `tools/menu-art/icons.mjs` and its symbol in `src/icons.ts`. A symbol without one still shows as the device's own emoji.
- The menus don't change with the town's day and night, and the start screen is always a summer evening. The night picture needs retaking if campus changes a lot.
