// What the measuring gets wrong, put right by hand after looking at the aerial photo.
// Houses are named by the middle of their corners (x z), as in the finished lines.
/**
 * `skip` leaves a house to the kit; `change` swaps one of a house's roofs for others; `dormers` adds to them;
 * `colour` is for a roof the measuring read in shade, or beside another.
 */
const BY_HAND = {
  'college-hill': {
    skip: [
      // Big new buildings stand on these outlines now.
      [772.3, -445.8], [755.4, -442.5], [773.4, -431], [256.4, -275], [246.3, -261.4],
      // No house to be seen there.
      [420.9, 58], [420.2, 73.8], [440.8, 129.6], [428, 71.2], [453.7, 79.1], [924.6, -278.8], [237.4, -503],
    ],
  },
  'pioneer-hill': {
    colour: [
      { at: [447.6, 759.9], roof: '#5c6a6c' },
      { at: [-112.8, 402], roof: '#e6e1d6' },
      { at: [103.3, 369.3], roof: '#e6e1d6' },
      { at: [-455.7, 704.7], roof: '#70a088' },
      { at: [31.1, 915.5], roof: '#78a090' },
      { at: [-429.8, 697.1], roof: '#a0a098' },
      { at: [-445.1, 869], roof: '#98a890' },
    ],
  },
  'military-hill': {
    skip: [
      // Empty pads and bare ground in the photo: homes that have gone since the outlines were drawn.
      [-681.3, -471.5], [-580.7, -388.4], [-700.5, -473.7], [-723, -416.4], [-600.3, -393.9], [-714.5, -470.4],
      [-731.5, -422], [-644.9, -469], [-579.5, -395.9], [-854.7, -737.9], [-855.4, -718.6],
    ],
    change: [
      // A tall gable with a second across it, which the measuring took for one great slope.
      { at: [-902.9, -1465.7], roofs: ['su+ -8.1 8.1 -7.8 7.8 1.9 10.2', 'gw@0.3 -4.5 8.1 -7.8 7.8 4.2 4.3,gu -4.5 8.1 -4.4 2.6 5.3 2.7,su+ -8.1 -4.5 -7.8 7.8 2.6 1.9'] },
    ],
    colour: [
      // Under trees, half in shade, or a tarpaulin.
      { at: [-726, -1247.4], roof: '#d0ccc0' },
      { at: [-111.4, -1231], roof: '#a8a8a0' },
      { at: [125.1, -1195.6], roof: '#908c80' },
      { at: [-142.6, -916.7], roof: '#a86058' },
      { at: [-752.3, -456.7], roof: '#989890' },
      { at: [-631.9, -267.1], roof: '#a8b0b0' },
      { at: [-669.2, -421.8], roof: '#c8c4bc' },
      { at: [112.8, -1339.6], roof: '#808080' },
      { at: [-284.7, -683.5], roof: '#687078' },
      { at: [-593.7, -718.1], roof: '#808078' },
      { at: [-223.4, -788.4], roof: '#909490' },
      { at: [-585, -1099.8], roof: '#a0a4a0' },
      { at: [-724.4, -1224], roof: '#686c68' },
      { at: [-355.6, -825], roof: '#606868' },
    ],
  },
};

const at = (spot) => (line) => Math.abs(line.at[0] - spot[0]) < 0.3 && Math.abs(line.at[1] - spot[1]) < 0.3;

/** Finds one house by its middle, or stops: a correction that no longer fits anything should be looked at again. */
function find(lines, spot) {
  const line = lines.find(at(spot));
  if (!line) throw new Error(`corrections.mjs: no house at ${spot}`);
  return line;
}

export function corrections(hill, lines) {
  const { skip = [], change = [], dormers = [], colour = [] } = BY_HAND[hill] ?? {};
  for (const { at: spot, roofs: [from, to] } of change) {
    const line = find(lines, spot), k = line.roofs.indexOf(from);
    if (k < 0) throw new Error(`corrections.mjs: the house at ${spot} has no roof "${from}" (it has ${line.roofs.join(', ')})`);
    line.roofs.splice(k, 1, ...to.split(','));
  }
  for (const { at: spot, add } of dormers) find(lines, spot).dormers.push(...add);
  for (const { at: spot, roof } of colour) find(lines, spot).roof = roof;
  const skipped = new Set(skip.map((spot) => find(lines, spot)));
  return lines.filter((line) => !skipped.has(line));
}
