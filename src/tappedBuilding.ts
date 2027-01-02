import type { MapBuilding, MapPlace } from './data';
import { placesInside } from './buildings';

/** What a tapped building opens: a shop's card, the building's own, or nothing. */
export type Opens = { kind: 'place'; index: number } | { kind: 'building'; index: number } | null;

/**
 * Says what tapping a building opens. People tap the shop they see, not its little pin, so a
 * building that is a shop opens that shop's card (hours, phone and all), and one that holds
 * several, without a name of its own, opens the one nearest the tap. A building with its own name
 * opens its own card, which lists what's inside.
 */
export class TappedBuilding {
  private readonly pins: Map<number, number[]>;

  constructor(private readonly buildings: readonly MapBuilding[], private readonly places: readonly MapPlace[]) {
    const indexes = new Map(places.map((place, i) => [place, i]));
    this.pins = new Map([...placesInside(buildings, places)].map(([building, inside]) => [building, inside.map((place) => indexes.get(place)!)]));
  }

  /** What tapping building `index` at a point of the map opens. */
  opens(index: number, x: number, z: number): Opens {
    const name = this.buildings[index]?.n, pins = this.pins.get(index) ?? [];
    const away = (i: number) => Math.hypot(this.places[i].x - x, this.places[i].z - z);
    const shops = name ? pins.filter((i) => this.places[i].n.toLowerCase() === name.toLowerCase()) : [...pins].sort((a, b) => away(a) - away(b));
    if (shops.length) return { kind: 'place', index: shops[0] };
    return name ? { kind: 'building', index } : null;
  }

  /** The shops inside a building, by name. */
  inside(index: number): number[] {
    return [...(this.pins.get(index) ?? [])].sort((a, b) => this.places[a].n.localeCompare(this.places[b].n));
  }
}
