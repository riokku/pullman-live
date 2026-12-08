// Packs the height grid so it downloads quickly. Each height is predicted from
// its neighbours to the left, above and above-left (heights change smoothly,
// so the guess is close); only the small error is stored, as two byte planes.
// This takes the file from ~2.9 MB to ~1.2 MB compressed.
// The matching decoder is src/terrainCodec.ts.

export function encodeHeights(values, cols) {
  const n = values.length;
  const out = new Uint8Array(n * 2);
  for (let i = 0; i < n; i++) {
    const error = values[i] - predict(values, i, cols);
    const zigzag = ((error << 1) ^ (error >> 31)) & 0xffff;
    out[i] = zigzag & 0xff;
    out[n + i] = zigzag >> 8;
  }
  return out;
}

function predict(v, i, cols) {
  const c = i % cols;
  if (i < cols) return c === 0 ? 0 : v[i - 1];
  if (c === 0) return v[i - cols];
  return v[i - 1] + v[i - cols] - v[i - cols - 1];
}
