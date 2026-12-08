// A small decoder for the GTFS Realtime "vehicle positions" feed.
// The feed is Protocol Buffers; we read only the few fields the map needs
// rather than pulling in a whole protobuf library.
// Field numbers: https://gtfs.org/documentation/realtime/proto/

export interface LiveVehicle {
  vehicleId: string;
  label?: string;
  tripId?: string;
  routeId?: string;
  lat: number;
  lon: number;
  /** degrees clockwise from north */
  bearing?: number;
  /** meters per second */
  speed?: number;
  /** seconds since 1970 */
  timestamp?: number;
}

const WIRE_VARINT = 0;
const WIRE_64BIT = 1;
const WIRE_BYTES = 2;
const WIRE_32BIT = 5;

class ProtoReader {
  private readonly bytes: Uint8Array;
  private readonly end: number;
  private pos: number;

  constructor(bytes: Uint8Array, start = 0, end = bytes.length) {
    this.bytes = bytes;
    this.pos = start;
    this.end = end;
  }

  varint(): number {
    let result = 0;
    let scale = 1;
    for (;;) {
      if (this.pos >= this.end) throw new Error('Truncated protobuf varint');
      const b = this.bytes[this.pos++];
      result += (b & 0x7f) * scale;
      if (b < 0x80) return result;
      scale *= 128;
    }
  }

  float(): number {
    const value = new DataView(this.bytes.buffer, this.bytes.byteOffset + this.pos, 4).getFloat32(0, true);
    this.pos += 4;
    return value;
  }

  /** A reader over the next length-delimited field (a nested message). */
  message(): ProtoReader {
    const length = this.varint();
    const nested = new ProtoReader(this.bytes, this.pos, this.pos + length);
    this.pos += length;
    return nested;
  }

  string(): string {
    const length = this.varint();
    const text = new TextDecoder().decode(this.bytes.subarray(this.pos, this.pos + length));
    this.pos += length;
    return text;
  }

  skip(wireType: number): void {
    if (wireType === WIRE_VARINT) this.varint();
    else if (wireType === WIRE_64BIT) this.pos += 8;
    else if (wireType === WIRE_BYTES) {
      const length = this.varint(); // read first: it moves `pos` past the length
      this.pos += length;
    }
    else if (wireType === WIRE_32BIT) this.pos += 4;
    else throw new Error(`Unsupported protobuf wire type ${wireType}`);
  }

  /**
   * Visits each field. `read` must consume the field's value and return true,
   * or return false to have it skipped.
   */
  fields(read: (field: number, wireType: number) => boolean): void {
    while (this.pos < this.end) {
      const key = this.varint();
      const wireType = key & 7;
      if (!read(Math.floor(key / 8), wireType)) this.skip(wireType);
    }
  }
}

function readTrip(r: ProtoReader, v: Partial<LiveVehicle>): void {
  r.fields((field, wire) => {
    if (wire !== WIRE_BYTES) return false;
    if (field === 1) v.tripId = r.string();
    else if (field === 5) v.routeId = r.string();
    else return false;
    return true;
  });
}

function readPosition(r: ProtoReader, v: Partial<LiveVehicle>): void {
  r.fields((field, wire) => {
    if (wire !== WIRE_32BIT) return false;
    if (field === 1) v.lat = r.float();
    else if (field === 2) v.lon = r.float();
    else if (field === 3) v.bearing = r.float();
    else if (field === 5) v.speed = r.float();
    else return false;
    return true;
  });
}

function readVehicleDescriptor(r: ProtoReader, v: Partial<LiveVehicle>): void {
  r.fields((field, wire) => {
    if (wire !== WIRE_BYTES) return false;
    if (field === 1) v.vehicleId = r.string();
    else if (field === 2) v.label = r.string();
    else return false;
    return true;
  });
}

function readVehiclePosition(r: ProtoReader): LiveVehicle | null {
  const v: Partial<LiveVehicle> = {};
  r.fields((field, wire) => {
    if (field === 1 && wire === WIRE_BYTES) readTrip(r.message(), v);
    else if (field === 2 && wire === WIRE_BYTES) readPosition(r.message(), v);
    else if (field === 5 && wire === WIRE_VARINT) v.timestamp = r.varint();
    else if (field === 8 && wire === WIRE_BYTES) readVehicleDescriptor(r.message(), v);
    else return false;
    return true;
  });
  if (v.lat === undefined || v.lon === undefined) return null;
  return { ...v, vehicleId: v.vehicleId ?? v.label ?? `${v.lat},${v.lon}`, lat: v.lat, lon: v.lon };
}

/** Decodes a GTFS Realtime FeedMessage and returns the vehicles in it. */
export function decodeVehiclePositions(bytes: Uint8Array): LiveVehicle[] {
  const vehicles: LiveVehicle[] = [];
  const feed = new ProtoReader(bytes);
  feed.fields((field, wire) => {
    if (field !== 2 || wire !== WIRE_BYTES) return false; // FeedMessage.entity
    const entity = feed.message();
    entity.fields((f, w) => {
      if (f !== 4 || w !== WIRE_BYTES) return false; // FeedEntity.vehicle
      const vehicle = readVehiclePosition(entity.message());
      if (vehicle) vehicles.push(vehicle);
      return true;
    });
    return true;
  });
  return vehicles;
}
