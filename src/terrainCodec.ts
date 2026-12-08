// Unpacks the height grid written by tools/terrain-codec.mjs (see there for the format).

export function decodeHeights(bytes: Uint8Array, cols: number): Uint16Array {
  const n = bytes.length / 2;
  const v = new Uint16Array(n);
  for (let i = 0; i < n; i++) {
    const zigzag = bytes[i] | (bytes[n + i] << 8);
    const error = (zigzag >>> 1) ^ -(zigzag & 1);
    const c = i % cols;
    let guess: number;
    if (i < cols) guess = c === 0 ? 0 : v[i - 1];
    else if (c === 0) guess = v[i - cols];
    else guess = v[i - 1] + v[i - cols] - v[i - cols - 1];
    v[i] = guess + error;
  }
  return v;
}
