import * as THREE from 'three';
import { measure } from '../bounds';

/** A shape as plain numbers, which can be handed between the page and a helper without being copied. */
export interface PackedShape {
  attributes: Record<string, { array: THREE.TypedArray; itemSize: number; normalized: boolean }>;
  index: THREE.TypedArray | null;
  groups: { start: number; count: number; materialIndex?: number }[];
  /** The ball round it: worked out by the helper, as drawing needs it. */
  sphere: [x: number, y: number, z: number, radius: number] | null;
}

export function pack(geometry: THREE.BufferGeometry): PackedShape {
  measure(geometry);
  const { boundingSphere: ball, index, groups } = geometry;
  return {
    attributes: Object.fromEntries(Object.entries(geometry.attributes).map(([name, attribute]) => {
      if (!(attribute instanceof THREE.BufferAttribute)) throw new Error(`${name} isn't a plain list of numbers`);
      return [name, { array: attribute.array, itemSize: attribute.itemSize, normalized: attribute.normalized }];
    })),
    index: index?.array ?? null,
    groups: groups.map((g) => ({ ...g })),
    sphere: ball && [ball.center.x, ball.center.y, ball.center.z, ball.radius],
  };
}

export function unpack({ attributes, index, groups, sphere }: PackedShape): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  for (const [name, { array, itemSize, normalized }] of Object.entries(attributes)) geometry.setAttribute(name, new THREE.BufferAttribute(array, itemSize, normalized));
  if (index) geometry.setIndex(new THREE.BufferAttribute(index, 1));
  for (const g of groups) geometry.addGroup(g.start, g.count, g.materialIndex);
  if (sphere) geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(sphere[0], sphere[1], sphere[2]), sphere[3]);
  return geometry;
}

/** Everything in `message` that can be handed over rather than copied: the numbers of its shapes, and its pictures. */
export function handedOver(message: unknown): Transferable[] {
  const found = new Set<Transferable>();
  const look = (value: unknown): void => {
    if (ArrayBuffer.isView(value)) found.add(value.buffer as ArrayBuffer);
    else if (value instanceof ArrayBuffer || (typeof ImageBitmap !== 'undefined' && value instanceof ImageBitmap)) found.add(value);
    else if (value && typeof value === 'object' && !(value instanceof Map) && !(value instanceof Set)) for (const item of Object.values(value)) look(item);
  };
  look(message);
  return [...found];
}
