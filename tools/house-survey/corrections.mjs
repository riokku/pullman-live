// What the measuring gets wrong, put right by hand after looking at the aerial photo.
// Houses are named by the middle of their corners (x z), as in the finished lines.
/**
 * `skip` leaves a house to the kit; `change` swaps one of a house's roofs for another; `dormers` adds to them;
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
    line.roofs[k] = to;
  }
  for (const { at: spot, add } of dormers) find(lines, spot).dormers.push(...add);
  for (const { at: spot, roof } of colour) find(lines, spot).roof = roof;
  const skipped = new Set(skip.map((spot) => find(lines, spot)));
  return lines.filter((line) => !skipped.has(line));
}
