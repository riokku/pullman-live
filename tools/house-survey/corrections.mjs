// What the measuring gets wrong, put right by hand after looking at the aerial photo.
// Houses are named by the middle of their corners (x z), as in the finished lines.
/**
 * `skip` leaves a house to the kit; `change` swaps one of a house's roofs for others; `dormers` adds to them, `bare` takes them off;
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
  'sunnyside-hill': {
    change: [
      // Great single slopes the measuring found under trees or on steep ground: an ordinary roof in the photo, its height a guess.
      { at: [-1011, 1646.9], roofs: ['su- -7.7 7.7 -6.6 6.6 1.9 9.5', 'hip -7.7 7.7 -6.6 6.6 5.2 4'] },
      { at: [-1447.9, 2030.5], roofs: ['su- -5.7 3.9 -8.9 6.9 1.9 7.9', 'gw -5.7 3.9 -8.9 6.9 2.8 2.6'] },
      { at: [-993.3, 1383.5], roofs: ['sw- -15.6 15.6 -5.3 5.3 1.9 6.9', 'gu -15.6 15.6 -5.3 5.3 3.4 2'] },
      { at: [-1335.2, 849.4], roofs: ['su+ -5.5 6 -5.9 8.1 2.6 7.6', 'hip -5.5 6 -5.9 8.1 4.2 3.6'] },
      { at: [-1090, 529.4], roofs: ['su- -6.4 8.6 -9.2 11.6 2.3 5.1', 'gw -6.4 8.6 -9.2 11.6 3.2 3'] },
      { at: [-742.1, 331], roofs: ['su- -8.8 8.8 -5.1 5.1 1.9 3.6', 'gu -8.8 8.8 -5.1 5.1 2.9 1.9'] },
      { at: [-644, 1676.3], roofs: ['sw- -11.6 5.8 -3.8 7.2 5.4 6.8', 'hip -11.6 5.8 -3.8 7.2 5.4 4'] },
      { at: [-776.1, 1687.1], roofs: ['su+ -9.7 1 -7.6 -4.4 1.9 8.8', 'su+ -9.7 1 -7.6 -4.4 3 3'] },
      { at: [-660.8, 244.1], roofs: ['su+ -4.9 4.9 0.5 4.2 1.9 8.6', 'su+ -4.9 4.9 0.5 4.2 2.4 1.6'] },
      { at: [-1048.4, 1307.9], roofs: ['gw@0.3 -7.7 7.7 -6.5 6.5 1.9 8.4', 'gw -7.7 7.7 -6.5 6.5 3.4 4.2'] },
    ],
    bare: [[-1048.4, 1307.9]],
    colour: [
      { at: [-1011, 1646.9], roof: '#7c5c48' },
      { at: [-1303.6, 1904.2], roof: '#8a74a0' },
      { at: [-786.2, 1637.1], roof: '#8c6450' },
      { at: [-2006.5, 887.4], roof: '#687478' },
      { at: [-923.7, 912], roof: '#706c64' },
      { at: [-1048.4, 1307.9], roof: '#7c6458' },
      { at: [-1507.1, 828], roof: '#84644c' },
      { at: [-1068.5, 1181.8], roof: '#80604c' },
      { at: [-993.3, 1383.5], roof: '#585c5c' },
      { at: [-1053.3, 1449.9], roof: '#80604c' },
      { at: [-1267.4, 1308.3], roof: '#806450' },
      { at: [-965.6, 1345.7], roof: '#7c6050' },
      { at: [-1028.6, 1348.9], roof: '#687470' },
      { at: [-828.1, 1489.8], roof: '#5c6462' },
      { at: [-769.3, 1339.6], roof: '#c0c0b8' },
      { at: [-733.8, 1447.5], roof: '#c8c8c0' },
      { at: [-897.5, 623.5], roof: '#68706c' },
      { at: [-874.1, 1374.9], roof: '#7c6458' },
      { at: [-665, 1318.6], roof: '#e0e0dc' },
      { at: [-708.8, 1371.3], roof: '#c8c8c8' },
      { at: [-596.3, 1339.9], roof: '#e6e1d6' },
      { at: [-638.6, 1396.4], roof: '#8a9088' },
      { at: [-633.1, 1409.9], roof: '#d0d0c8' },
      { at: [-639.8, 122.6], roof: '#b0685c' },
    ],
  },
  'west-pullman': {
    change: [
      // Hipped in the photo and by their heights, where the fit made one great slope or gable.
      { at: [-2494.1, -2.7], roofs: ['su+ -8.8 0.5 -6 6 2.5 6', 'su+ -8.8 -4.2 -6 6 2.5 2.8'] },
      { at: [-2494.1, -2.7], roofs: ['gu 0.5 8.8 -6 6 5.4 3.3', 'hip -4.2 8.8 -6 6 5.3 3.2'] },
      { at: [-2248.3, 105.1], roofs: ['gu@0.3 -7.7 0.8 -3.2 8.8 5.3 2.2', 'hip -7.7 4 -3.2 8.8 5.3 2.3'] },
      { at: [-2248.3, 105.1], roofs: ['su- 0.8 8 -3.2 8.8 3.2 3.7', 'su- 4 8 -3.2 8.8 3.2 2.1'] },
      { at: [-2352.8, 102.6], roofs: ['gw -8.4 8.4 -7.7 7.7 3 5.6', 'hip -8.4 8.4 -7.7 7.7 3 5.6'] },
      { at: [-2688.5, 111.9], roofs: ['su- -6.3 3.1 -6.1 -3 1.9 6.2', 'gw -0.3 3.1 -6.1 -3 4 1.2,flat -6.3 -0.3 -6.1 -3 2.8 0'] },
    ],
    bare: [[-2494.1, -2.7], [-2248.3, 105.1]],
    colour: [
      { at: [-2632.8, -221.5], roof: '#6c5a4a' },
      { at: [-1666.1, 260.7], roof: '#8c6450' },
      { at: [-1503.6, -151.5], roof: '#c8ccc8' },
      { at: [-1647.6, -248.4], roof: '#c0c0b8' },
      { at: [-1608.3, 114.2], roof: '#80684c' },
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
  const { skip = [], change = [], dormers = [], bare = [], colour = [] } = BY_HAND[hill] ?? {};
  for (const { at: spot, roofs: [from, to] } of change) {
    const line = find(lines, spot), k = line.roofs.indexOf(from);
    if (k < 0) throw new Error(`corrections.mjs: the house at ${spot} has no roof "${from}" (it has ${line.roofs.join(', ')})`);
    line.roofs.splice(k, 1, ...to.split(','));
  }
  for (const spot of bare) find(lines, spot).dormers = [];
  for (const { at: spot, add } of dormers) find(lines, spot).dormers.push(...add);
  for (const { at: spot, roof } of colour) find(lines, spot).roof = roof;
  const skipped = new Set(skip.map((spot) => find(lines, spot)));
  return lines.filter((line) => !skipped.has(line));
}
