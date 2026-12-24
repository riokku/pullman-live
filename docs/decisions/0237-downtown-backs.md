# 0237: The backs of downtown

## Context

The shops on East Main had good fronts and bare backs, though the river path, the footbridge, the plaza and the parking lot all look at the backs. Real ones carry downtown's best-known murals.

## Decision

Five buildings get proper backs, matched to photos that are looked at and never copied (the Downtown Pullman Association's mural tour, the Pullman Arts Foundation, The Clio, Waymarking and the aerial view).

- **400 East Main:** the Riverside Mural along the river, round two rows of windows over a stone footing, and the bright mural on Pine Street Plaza with its five windows, glass entrance and light-blue piers.
- **460 East Main:** a new model, with the End Racism Now mural along the parking lot.
- **Bridgeway Centre:** the stepped back in cream siding with green caps, white-framed windows, a balcony, and parking underneath. The ivy is gone, as in the photos.
- **Plasma Center:** a cream wall with a door under a white awning, conduits and meter boxes.
- **The tan block with the medallion:** a door, a loading door on a step, two windows, a meter and a downpipe.

**The murals are our own simplified paintings.** They keep the real colours, subjects, layout and words, not the artists' drawings. `docs/painting/mural_kit.py` turns flat shapes into one sheet of triangles, so nothing flickers. The artists are Tori Shao with Sarah Barnett (Riverside), Patrick Siler (plaza) and Jiemei Lin (End Racism Now).

`docs/painting/downtown_backs.py` changes only the backs of models made earlier; their fronts stay as they were. The alley behind them is asphalt now, as in the aerial view (`src/sites/downtown-backs.ts`).

## Consequences

- Triangles: 400 East Main 7,896 (from 826), Bridgeway 1,854 and 1,421, Plasma Center 1,089, the tan block 864. 400 East Main is over our usual 6,000 because it carries two murals. The models add about 0.6 MB to download.
- No photo of the whole End Racism Now wall was found. Its place, the east side of 460, is worked out from the mural tour's map and what stands round it in the photos. Chris confirmed the wall. The welcome line's wording comes from news reports, and its place on the wall is partly a guess.
- 460 East Main is 3,409 triangles; its front, river windows and height are estimated.
- Estimated: all of the tan block's back; the plaza end of the Bridgeway's back; and the Plasma Center's height, which is as it was and looks tall beside the photo.
- 400 East Main's walls are 0.7 m taller than before, measured against its door in the photo. This replaces decision 0158's guesses for the back and the plaza side.
- In snow, some lies on the floor of the Bridgeway's covered parking.
- Not done: Market on Main's back, the south side of Main towards Paradise Street, and the Pups & Cups mural, whose building isn't certain.
