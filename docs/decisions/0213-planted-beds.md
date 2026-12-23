# 0213: Plants in the parking lot beds

## Context

The islands traced in the parking lots (decision 0206) had flat tops: one brown for bark, one olive green for grass. The bark beds were nearly empty, and the green ones stayed the same green in autumn and winter while the lawns round them turned.

## Decision

- The bark beds are planted with low shrubs and clumps of ornamental grass (`src/lotBeds.ts`), about one shrub for every 9 m². Aerial photos (Esri World Imagery, looked at and never copied) show the beds sparse, in loose groups with bark between.
- The shrubs are added to the survey's bushes, so they get the same leaves, seasons, snow and shadows. The town's bushes are thinned out to keep it quick, but these 900 or so are always drawn. Nothing is planted over a bush or trunk the survey found.
- The grass clumps turn gold in autumn, stand as straw in winter and go under the snow. They're only drawn within 110 m.
- The bark has chips close up and redder and greyer drifts further off.
- The grass islands use the ground's own paint, so they match the lawns beside them in every season.

## Consequences

- Where each plant stands is invented. The photos show that something grows in the beds, but not each plant or what kind it is.
- Some beds look like pale gravel in the photos, such as those by the garden yard. They're still drawn as bark.
- No tufts of grass stand up on the grass islands, as they do on the lawns: the lots count as paved.
