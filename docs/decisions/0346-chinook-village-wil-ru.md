# 0346: Yakama Village's tall buildings, Chinook Village and the Wil-Ru Apartments, matched to photos

**Context.** Decision 0344 left out Yakama Village's four three-storey buildings. Next to them, two more complexes south of campus were still plain boxes: Chinook Village, WSU's apartments on Chinook Drive (41 buildings on the map), and the Wil-Ru Apartments on Bleasner Drive, whose big parking lot was missing too.

**Decision.** 49 models, from three scripts on top of `docs/painting/village_kit.py`. Every roof, step and ridge height is where the 2024 lidar survey's own points put it. The walls come from photos, which were looked at and never copied.

| Buildings | Triangles each | Compared with | Estimated |
| --- | --- | --- | --- |
| Yakama M, N, P, Q | 1,064 to 1,604 | the survey, the aerial view (the slatted decks) | the walls and doors follow the photo of L; no photo of these four was found |
| Chinook flats (A, B, C, E, F, S, T, U, V, X, Z) | 752 to 1,041 | the university housing page's two photos, one of F's front and one of a deck side | the end walls; the landings inside the open stairs |
| Chinook townhouses (D, G, H, J to N, P, Q, R, W, Y: 28 pieces) | 280 to 616 | the survey, the aerial view, and L in the background of the photo of F | the backs, the ends, which side W and Y's doors are on |
| Chinook halls O and I | 240 / 354 | the survey, the aerial view | everything but their shape |
| Wil-Ru, four buildings | 1,805 to 1,851 | two photos of the fronts on a rental listing | the backs and outer sides (the survey shows a door hood there); which number each has, so none is shown |

- Wil-Ru's lot, walks, white walls and steps are in `src/sites/wil-ru-apartments.ts` and `src/parks/wilRuApartments.ts`; the globe lamps are part of the models. The photos show the wall and steps at one building; the survey shows the same bank at two more.
- Chinook's eastern walks are in `src/parks/chinookVillage.ts`. Those along the rows' doors are in shade in the aerial view, so they are estimated.
- Left out: the twenty buildings on Old Wawawai Road (no outside photo or sure name found), and Columbia Village, which is next in size.

**Consequences.** 49 more models of 23 to 76 KB each. A clear photo of any estimated side would settle it, and one change to a script then corrects every building that shares it.
