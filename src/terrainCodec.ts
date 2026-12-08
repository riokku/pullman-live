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

/**
 * Reads the pixels of the 8-bit greyscale PNG written by tools/terrain-codec.mjs
 * (unfiltered rows). Decoded by hand, not drawn to a canvas, so every byte comes
 * back exactly as written.
 */
export async function readGreyscalePng(file: ArrayBuffer): Promise<Uint8Array> {
  const view = new DataView(file);
  let offset = 8;
  let width = 0, height = 0;
  const parts: Uint8Array[] = [];
  while (offset < file.byteLength) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(...new Uint8Array(file, offset + 4, 4));
    if (type === 'IHDR') {
      width = view.getUint32(offset + 8);
      height = view.getUint32(offset + 12);
    } else if (type === 'IDAT') {
      parts.push(new Uint8Array(file, offset + 8, length));
    }
    offset += 12 + length;
  }
  const stream = new Blob(parts as BlobPart[]).stream().pipeThrough(new DecompressionStream('deflate'));
  const raw = new Uint8Array(await new Response(stream).arrayBuffer());
  const pixels = new Uint8Array(width * height);
  for (let r = 0; r < height; r++) {
    if (raw[r * (width + 1)] !== 0) throw new Error('Unexpected PNG row filter');
    pixels.set(raw.subarray(r * (width + 1) + 1, (r + 1) * (width + 1)), r * width);
  }
  return pixels;
}
