import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SkidMarks } from '../src/drive/skidMarks';

describe('tyre marks', () => {
  it('lays a strip from one wheel spot to the next, flat on the ground', () => {
    const marks = new SkidMarks();
    marks.add(0, 0, 0, 2, 10);
    expect(marks.count).toBe(1);
    const m = new THREE.Matrix4();
    marks.mesh.getMatrixAt(0, m);
    const at = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3();
    m.decompose(at, turn, size);
    expect(at.x).toBeCloseTo(0);
    expect(at.z).toBeCloseTo(1);
    expect(at.y).toBeGreaterThan(10);
    expect(size.z).toBeGreaterThan(2);
  });

  it('keeps only so many, dropping the oldest, and clears', () => {
    const marks = new SkidMarks();
    for (let i = 0; i < 2000; i++) marks.add(i, 0, i + 1, 0, 0);
    expect(marks.count).toBe(900);
    marks.clear();
    expect(marks.count).toBe(0);
  });

  it('skips a strip of no length', () => {
    const marks = new SkidMarks();
    marks.add(1, 1, 1, 1, 0);
    expect(marks.count).toBe(0);
  });
});
