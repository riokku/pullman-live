// A small decoder for the GTFS Realtime feeds: vehicle positions, trip updates and service alerts.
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

  /**
   * A signed 32-bit number (e.g. a delay in seconds). Negative values are sent
   * as ten-byte varints, so only the low 32 bits are kept.
   */
  int32(): number {
    let low = 0;
    let shift = 0;
    for (;;) {
      if (this.pos >= this.end) throw new Error('Truncated protobuf varint');
      const b = this.bytes[this.pos++];
      if (shift < 32) low |= (b & 0x7f) << shift;
      shift += 7;
      if (b < 0x80) return low | 0;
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

export interface StopTimeUpdate {
  stopSequence?: number;
  stopId?: string;
  /** predicted arrival, seconds since 1970 */
  arrivalTime?: number;
  /** seconds late (negative = early) */
  arrivalDelay?: number;
  departureTime?: number;
  departureDelay?: number;
  /** the bus won't stop here */
  skipped: boolean;
}

export interface LiveTripUpdate {
  tripId?: string;
  routeId?: string;
  /** the whole trip is cancelled */
  cancelled: boolean;
  /** seconds late for the whole trip, if the feed gives one */
  delay?: number;
  timestamp?: number;
  stops: StopTimeUpdate[];
}

const SCHEDULE_SKIPPED = 1;
const TRIP_CANCELED = 3;

function readStopTimeEvent(r: ProtoReader): { time?: number; delay?: number } {
  const event: { time?: number; delay?: number } = {};
  r.fields((field, wire) => {
    if (wire !== WIRE_VARINT) return false;
    if (field === 1) event.delay = r.int32();
    else if (field === 2) event.time = r.varint();
    else return false;
    return true;
  });
  return event;
}

function readStopTimeUpdate(r: ProtoReader): StopTimeUpdate {
  const u: StopTimeUpdate = { skipped: false };
  r.fields((field, wire) => {
    if (field === 1 && wire === WIRE_VARINT) u.stopSequence = r.varint();
    else if (field === 2 && wire === WIRE_BYTES) {
      const e = readStopTimeEvent(r.message());
      u.arrivalTime = e.time;
      u.arrivalDelay = e.delay;
    } else if (field === 3 && wire === WIRE_BYTES) {
      const e = readStopTimeEvent(r.message());
      u.departureTime = e.time;
      u.departureDelay = e.delay;
    } else if (field === 4 && wire === WIRE_BYTES) u.stopId = r.string();
    else if (field === 5 && wire === WIRE_VARINT) u.skipped = r.varint() === SCHEDULE_SKIPPED;
    else return false;
    return true;
  });
  return u;
}

function readTripUpdate(r: ProtoReader): LiveTripUpdate {
  const t: LiveTripUpdate = { cancelled: false, stops: [] };
  r.fields((field, wire) => {
    if (field === 1 && wire === WIRE_BYTES) {
      const trip = r.message();
      trip.fields((f, w) => {
        if (f === 1 && w === WIRE_BYTES) t.tripId = trip.string();
        else if (f === 5 && w === WIRE_BYTES) t.routeId = trip.string();
        else if (f === 4 && w === WIRE_VARINT) t.cancelled = trip.varint() === TRIP_CANCELED;
        else return false;
        return true;
      });
    } else if (field === 2 && wire === WIRE_BYTES) t.stops.push(readStopTimeUpdate(r.message()));
    else if (field === 4 && wire === WIRE_VARINT) t.timestamp = r.varint();
    else if (field === 5 && wire === WIRE_VARINT) t.delay = r.int32();
    else return false;
    return true;
  });
  return t;
}

/** Decodes a GTFS Realtime FeedMessage and returns its trip updates (predicted times). */
export function decodeTripUpdates(bytes: Uint8Array): LiveTripUpdate[] {
  const updates: LiveTripUpdate[] = [];
  const feed = new ProtoReader(bytes);
  feed.fields((field, wire) => {
    if (field !== 2 || wire !== WIRE_BYTES) return false;
    const entity = feed.message();
    entity.fields((f, w) => {
      if (f !== 3 || w !== WIRE_BYTES) return false; // FeedEntity.trip_update
      updates.push(readTripUpdate(entity.message()));
      return true;
    });
    return true;
  });
  return updates;
}

/** A Pullman Transit service alert: a detour, closed stop, holiday service and so on. */
export interface ServiceAlert {
  id: string;
  /** when it applies, in seconds since 1970; no periods means "until further notice" */
  periods: { start?: number; end?: number }[];
  /** what it's about; an alert naming only the agency is about all buses */
  agencies: string[];
  routes: string[];
  stops: string[];
  trips: string[];
  /** GTFS Realtime cause and effect codes (e.g. effect 1 = no service, 4 = detour) */
  cause?: number;
  effect?: number;
  header: string;
  description: string;
  url?: string;
}

/** Decodes a GTFS Realtime "service alerts" feed. */
export function decodeAlerts(bytes: Uint8Array): ServiceAlert[] {
  const alerts: ServiceAlert[] = [];
  const feed = new ProtoReader(bytes);
  feed.fields((field, wire) => {
    if (field !== 2 || wire !== WIRE_BYTES) return false;
    const entity = feed.message();
    let id = '';
    let alert: ServiceAlert | null = null;
    entity.fields((f, w) => {
      if (f === 1 && w === WIRE_BYTES) id = entity.string(); // FeedEntity.id
      else if (f === 5 && w === WIRE_BYTES) alert = readAlert(entity.message()); // FeedEntity.alert
      else return false;
      return true;
    });
    if (alert) alerts.push({ ...(alert as ServiceAlert), id });
    return true;
  });
  return alerts;
}

function readAlert(r: ProtoReader): ServiceAlert {
  const alert: ServiceAlert = { id: '', periods: [], agencies: [], routes: [], stops: [], trips: [], header: '', description: '' };
  r.fields((f, w) => {
    if (f === 1 && w === WIRE_BYTES) {
      const period: { start?: number; end?: number } = {};
      const m = r.message();
      m.fields((pf, pw) => {
        if (pw !== WIRE_VARINT) return false;
        if (pf === 1) period.start = m.varint();
        else if (pf === 2) period.end = m.varint();
        else return false;
        return true;
      });
      alert.periods.push(period);
    } else if (f === 5 && w === WIRE_BYTES) {
      const m = r.message(); // EntitySelector
      m.fields((ef, ew) => {
        if (ef === 1 && ew === WIRE_BYTES) alert.agencies.push(m.string());
        else if (ef === 2 && ew === WIRE_BYTES) alert.routes.push(m.string());
        else if (ef === 5 && ew === WIRE_BYTES) alert.stops.push(m.string());
        else if (ef === 4 && ew === WIRE_BYTES) {
          const trip = m.message();
          trip.fields((tf, tw) => {
            if (tw !== WIRE_BYTES) return false;
            if (tf === 1) alert.trips.push(trip.string());
            else if (tf === 5) alert.routes.push(trip.string());
            else return false;
            return true;
          });
        } else return false;
        return true;
      });
    } else if (f === 6 && w === WIRE_VARINT) alert.cause = r.varint();
    else if (f === 7 && w === WIRE_VARINT) alert.effect = r.varint();
    else if (f === 8 && w === WIRE_BYTES) alert.url = readTranslated(r.message()) || undefined;
    else if (f === 10 && w === WIRE_BYTES) alert.header = readTranslated(r.message());
    else if (f === 11 && w === WIRE_BYTES) alert.description = readTranslated(r.message());
    else return false;
    return true;
  });
  return alert;
}

/** The English text of a TranslatedString (or the first one, if none is marked English). */
function readTranslated(r: ProtoReader): string {
  let first = '';
  let english = '';
  r.fields((f, w) => {
    if (f !== 1 || w !== WIRE_BYTES) return false;
    const t = r.message();
    let text = '';
    let language = '';
    t.fields((tf, tw) => {
      if (tw !== WIRE_BYTES) return false;
      if (tf === 1) text = t.string();
      else if (tf === 2) language = t.string();
      else return false;
      return true;
    });
    if (!first) first = text;
    if (!english && language.toLowerCase().startsWith('en')) english = text;
    return true;
  });
  return (english || first).trim();
}
