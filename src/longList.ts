/** How many numbers are kept in each piece. */
const PIECE = 1 << 18;

type Numbers = Float32Array<ArrayBuffer> | Uint32Array<ArrayBuffer>;

/** A list of numbers that gets very long, kept in pieces: half the room of an ordinary one, and never copied to make it longer. */
export class LongList<T extends Numbers> {
  length = 0;
  private readonly pieces: T[] = [];
  private filled = PIECE;

  constructor(private readonly kind: new (length: number) => T) {}

  add(value: number): void {
    if (this.filled === PIECE) {
      this.pieces.push(new this.kind(PIECE));
      this.filled = 0;
    }
    this.pieces[this.pieces.length - 1][this.filled++] = value;
    this.length++;
  }

  addAll(values: ArrayLike<number>): void { for (let i = 0; i < values.length; i++) this.add(values[i]); }

  /** All of it in one piece. The list is left empty, to give back its room. */
  take(): T {
    const all = new this.kind(this.length), { pieces } = this;
    for (let at = 0; pieces.length > 0; at += PIECE) {
      const piece = pieces.shift()!;
      all.set(piece.subarray(0, this.length - at), at);
      letGo(piece);
    }
    this.length = 0;
    this.filled = PIECE;
    return all;
  }
}

/** (Newer than TypeScript's list of what every browser has: Safari's had it since 2024.) */
type Movable = ArrayBuffer & { transfer?: (length: number) => ArrayBuffer };

/** A longer copy of `list`, with noughts at the end, that takes over its room where the browser can: `list` may be empty afterwards. */
export function lengthen<T extends Numbers>(list: T, length: number): T {
  const kind = list.constructor as { new (from: number | ArrayBuffer): T }, buffer: Movable = list.buffer;
  if (buffer.transfer && buffer.byteLength === list.byteLength) return new kind(buffer.transfer(length * list.BYTES_PER_ELEMENT));
  const longer = new kind(length);
  longer.set(list);
  return longer;
}

/** Gives back the room `list` takes now, rather than whenever the browser next tidies up. */
export function letGo(list: Numbers): void { (list.buffer as Movable).transfer?.(0); }
