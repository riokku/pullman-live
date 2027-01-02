# 0348: The rest of Emerald Downs and Churchill Downs, and Pimlico

**Context.** Decision 0340 modelled the 21 biggest buildings of Emerald Downs and Churchill Downs, which left plain blocks standing between them, and left Pimlico, up the hill, for later.

| Complex | Added here |
| --- | --- |
| Emerald Downs | E, L, M, N, O, P, R: every lettered building is now done |
| Churchill Downs | C, E, J, L, N and the leasing office: the whole complex is now done |
| Pimlico | B, C, D, both Fs, G to O, CC, FF, GG, JJ, LL, NN, OO: 21 of its 30 apartment buildings |

**Decision.** They use the same parts (`docs/painting/downs_kit.py`), lidar measurements and listing photos as decision 0340. The kit gained shallower blocks, the one-storey laundry against a block's end, bare foundations under the downhill side and two-toned ends.

The lidar shows two kinds of shorter Pimlico building: those with narrow ends have shallow eaves, those without have deeper ones. The photos show flat bays on the first kind (K, N) and eight-sided bays on the second (M, DD), so each unphotographed building gets the bays its roof points to.

| Seen in photos | Estimated |
| --- | --- |
| Emerald Downs: P's and M's fronts, M's laundry | the fronts of E, L, N, O and R (they repeat P); E's laundry |
| Churchill Downs: the leasing office from its lot | the office's garden side and far ends; the walls of C, E, J, L and N (they repeat buildings seen in photos); J's and N's laundries |
| Pimlico: fronts of K, L, M, N; DD close up; the back of a red row and of a teal building | teal for the other single letters (J is red in the aerial view) and red for the double letters (JJ is red there too); the walls of every building but K, L, M and N; green edges on J, red ones on JJ and LL |

- A letter's side is a guess (facing the lot), except on Emerald's P and M and Pimlico's K, L, M and N.
- The map calls two Pimlico buildings F. The eastern one may be E, but nothing found says so, so it has no letter.
- Pimlico's lots, walks and islands are traced over the aerial view in `src/sites/pimlico.ts`. Each carport is part of the nearest model.

**Consequences.** Nine Pimlico buildings at the top of the hill (A, AA, BB, DD, EE, HH, II, KK, MM) lie past the edge of this round and are still plain; the same script can build them. Also plain: Pimlico's office and maintenance building, Emerald Downs' office, mailboxes and maintenance building (no photo of Emerald's was found), and Providence Court.
