# 0004: Trees from the lidar survey

## Context

The map's trees were scattered at random where trees were likely (thick in woods, scattered in parks and yards), because OpenStreetMap doesn't list Pullman's trees. Chris wants the trees where they really are. There is no public tree inventory for Pullman: the city publishes only a street-tree planting guide, and WSU's campus inventory isn't online. The USGS lidar survey that gives the map its hills (project WA_6County_A24, flown Sept–Dec 2024) also publishes its raw laser points, about 16 per square metre, which hit treetops as well as the ground.

## Decision

- `tools/fetch-trees.mjs` reads the survey's 77 point tiles (about 2.6 GB, cached in `tools/.cache/lidar-points/`, never committed) and writes `public/data/trees.json`: for each tree, where it stands, its height, its crown's width and whether it looks evergreen.
- For each square metre it keeps the lowest ground hit and the highest other hit. The difference is how tall whatever stands there is. A square counts as tree if it is at least 3 m tall, isn't inside an OpenStreetMap building (or within a metre of one) or water, and has laser hits at most heights from 2 m up to its top. Roofs have nothing under them, and overhead power lines sit at only two or three heights. Squares on their own or in thin lines are dropped too.
- Each local high point is one tree. How far round it must be the highest grows with the tree's height, so one big crown makes one tree. Its crown width is how far out the height stays above a third of the top's. Trees whose tops are over a road, and lone thin high points (poles, lamps), are left out.
- A tree is evergreen when its crown is pointed: it loses at least about a metre of height for each metre out from the top. Round leafy crowns lose much less. This is a guess from shape, not a survey of species.
- The map plants each tree at its spot, on `Terrain.heightAt`, as tall and wide as measured. Computers show up to 30,000 trees and phones 8,000 (up from 14,000 and 5,000). Where there are more, the smallest are left out first.

## Consequences

- 48,444 trees: 9,783 evergreen and 38,661 leafy. Street trees, the trees along the creeks and those round the campus buildings appear where they really are.
- `trees.json` is about 1 MB (much less once the server compresses it).
- More trees cost more to draw: about 1.2 million more triangles on a computer. Phones get 8,000, the tallest ones.
- The survey was flown in autumn, when some leafy trees had dropped their leaves, so a few may be missed or read as evergreen.
- Trees planted or cut down since 2024 aren't reflected until a newer survey is used.
- Species aren't known, so each tree gets one of five Blender models picked by setting (Chris's choice), in `src/treeKinds.ts`:
  - Evergreens are ponderosa pines in OpenStreetMap woods, more than about 60 m from any building (out on the hills), or 24 m tall and over. Elsewhere, among houses and on campus, they're spruces, with one in five a pine.
  - Leafy trees within about 30 m of a creek or pond are cottonwoods (standing in for willows too). Tall narrow ones (10 m and up, at least 2.6 times as tall as they're wide) are poplars, like the farm windbreaks. The rest are round street and yard trees, drawn as maples.
  - Every tree keeps its measured height and crown width; the model is stretched to fit. The models are 42–94 triangles each and load (25 KB) after the map shows. Until then, or if they can't load, the old simple shapes are drawn.
  - With these rules, the map has about 17,000 maples, 5,800 spruces, 3,800 pines, 1,500 poplars and 1,500 cottonwoods on a computer. It's a best guess by setting: a given tree may be the wrong species.
