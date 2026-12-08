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

/**
 * Wraps the packed bytes as an 8-bit greyscale PNG (each byte is one pixel,
 * rows of `width`), so the file compresses itself and any web host serves it.
 * The browser unwraps it in src/terrainCodec.ts without drawing it.
 */
export async function toPng(bytes, width) {
  const { deflateSync, crc32 } = await import('node:zlib');
  const height = bytes.length / width;
  const raw = Buffer.alloc((width + 1) * height);
  for (let r = 0; r < height; r++) {
    raw[r * (width + 1)] = 0; // filter: none
    Buffer.from(bytes.buffer, bytes.byteOffset + r * width, width).copy(raw, r * (width + 1) + 1);
  }
  const chunk = (type, data) => {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, 'ascii');
    data.copy(out, 8);
    out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bits per pixel
  header[9] = 0; // greyscale
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
