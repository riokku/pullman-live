// A tiny Protocol Buffers writer, only for building test feeds.

type Field = [field: number, value: number | string | Field[] | { int32: number } | { float: number }];

function varint(n: number | bigint): number[] {
  let v = BigInt.asUintN(64, BigInt(n));
  const out: number[] = [];
  do {
    let b = Number(v & 0x7fn);
    v >>= 7n;
    if (v) b |= 0x80;
    out.push(b);
  } while (v);
  return out;
}

export function encode(fields: Field[]): Uint8Array {
  const out: number[] = [];
  for (const [field, value] of fields) {
    if (typeof value === 'number') {
      out.push(...varint(field * 8), ...varint(value));
    } else if (typeof value === 'string') {
      const bytes = new TextEncoder().encode(value);
      out.push(...varint(field * 8 + 2), ...varint(bytes.length), ...bytes);
    } else if (Array.isArray(value)) {
      const bytes = encode(value);
      out.push(...varint(field * 8 + 2), ...varint(bytes.length), ...bytes);
    } else if ('int32' in value) {
      out.push(...varint(field * 8), ...varint(BigInt(value.int32)));
    } else {
      const b = new Uint8Array(new Float32Array([value.float]).buffer);
      out.push(...varint(field * 8 + 5), ...b);
    }
  }
  return new Uint8Array(out);
}
