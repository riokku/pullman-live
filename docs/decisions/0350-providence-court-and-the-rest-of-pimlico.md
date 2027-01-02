# 0350: Providence Court, and the rest of Pimlico

**Context.** Decision 0348 left nine Pimlico buildings at the top of the hill, its office, and all of Providence Court (880 NE Providence Court) as plain blocks.

| Complex | Added here |
| --- | --- |
| Pimlico | A, AA, BB, DD, EE, HH, II, KK, MM, the leasing office and the maintenance building, with the northern lots, lanes, walks and carports |
| Providence Court | A to R (eighteen buildings), the office and two small houses, the lots, the garden walks and the white fence |

**Decision.** Pimlico's nine use the script and the rules of decision 0348. Providence Court turned out to have designs of its own, read from listing photos and the lidar survey and built by `docs/painting/providence.py` with the same kit:

- **The row** (A to E, O to R), along the edge of the slope: wide gables over pairs of balconies towards the slope, steep porches towards the lot, a skirt of roof round each end. D and R step with the hill.
- **The garden buildings** (F to N): gables side by side over green balconies, open stairs between them. F, G and H are long, I, J, M and N shorter with hipped wings, K and L shortest.

| Seen in photos | Estimated |
| --- | --- |
| Pimlico: DD close up, a red row, the office from the drive | the walls of the other eight (they repeat the kinds seen, chosen by their roofs); the office's south side; all the maintenance building's walls and doors |
| Providence Court: the slope side of the row and O's south end; M from its corner; parts of F, G and H over the garden | the row's lot side (its porches are in the lidar; stairs, doors and windows are a guess) and north ends; the walls of I, J, K, L and N (they repeat M); the office's and the two small houses' walls |

- Providence Court's letter stands high on an end wall, as on M. Which end is a guess on the others; the row has none, because no photo shows where it goes.
- Lots, walks and islands are traced over the aerial view in `src/sites/pimlico.ts` and `src/sites/providence-court.ts`.

**Consequences.** Every apartment building in the four complexes is now modelled. Still missing: Providence Court's brick entrance sign (seen in a photo, but its spot isn't known) and Emerald Downs' office, mailboxes and maintenance building (no photo found).
