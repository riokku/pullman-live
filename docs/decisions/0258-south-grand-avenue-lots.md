# 0258: South Grand Avenue's lots and the home park's parking strips

## Context

Between downtown and the southern end of town, OpenStreetMap has the lanes of most shop lots on South Grand Avenue but not the lots, so shops stood on lawn. The mobile home park had parking strips at only about 25 homes (decision 0255).

## Decision

- **Traced like the other shop surroundings** (decision 0171): 11 new files in `src/sites/`, all starting `south-grand-`, hold the paved lots, gravel yards, planted beds and rows of spaces from downtown to the storage units at the edge of the map. The aerial photos were only looked at; none is in the project.
- **Lots already done were left alone**, such as the post office, City Hall, Dairy Queen, Grocery Outlet, Chevrolet, the south shops, Safeway and the building supply store.
- **Rows are placed by their backs.** Each `aisles` line in these files is only 10 cm wide and runs along the closed end of a row, so spaces land where the photo has them. Slanted rows are listed in `src/parkingSlants.ts` (decision 0210).
- **Yards are paved without spaces** where the photo shows none painted.
- **The home park has 30 more strips and lanes**, each beside a parked car, trailer or carport in the photo. One is a dirt lane, and one short lane end is paved.
- **The shop by the creek** had a gravel drive over what is really a paved front; the drive is gone.

## Checked against photos

Every traced block was put beside Esri's aerial photo, seen straight down, and corrected.

## Consequences

- Buildings weren't changed. Several have the wrong size or roof, and a few real ones are missing from OpenStreetMap; they are listed for a later task.
- Lanes mapped as parking aisles keep OpenStreetMap's line, so some spaces painted along them sit a metre or two off.
- About half the homes in the park still have no strip beside them, because no parking can be told apart from grass or lane in the photo.
- In shade, asphalt and packed gravel are hard to tell apart.
- The map ends just south of the two long sheds, so their yard stops there.
- Houses between the shops at the far south keep the yards from decision 0255.
