// Reading OpenStreetMap's sidewalk tags (used by fetch-map.mjs).

/**
 * Which sides of a street have a sidewalk, by OpenStreetMap's tags, looking along the way:
 * two letters, left then right: y (beside the curb), s (mapped as its own path), n (none),
 * ? (not tagged). Undefined when nothing is tagged.
 */
export function sidewalkSides(tags) {
  const letter = (v) => (v === undefined ? undefined : v === 'separate' ? 's' : v === 'no' || v === 'none' ? 'n' : 'y');
  let left, right;
  const s = tags.sidewalk;
  if (s === 'both' || s === 'yes' || s === 'separate') left = right = letter(s === 'separate' ? 'separate' : 'yes');
  else if (s === 'left') { left = 'y'; right = 'n'; }
  else if (s === 'right') { left = 'n'; right = 'y'; }
  else if (s === 'no' || s === 'none') left = right = 'n';
  if (tags['sidewalk:both']) left = right = letter(tags['sidewalk:both']);
  left = letter(tags['sidewalk:left']) ?? left;
  right = letter(tags['sidewalk:right']) ?? right;
  if (left === undefined && right === undefined) return undefined;
  return `${left ?? '?'}${right ?? '?'}`;
}
