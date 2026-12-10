import { existsSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PROP_MODELS } from '../src/drive/propModels';
import { PROPS } from '../src/drive/smashables';

describe('street thing models', () => {
  it('has a small model file for every kind of street thing', () => {
    expect(Object.keys(PROP_MODELS).sort()).toEqual(Object.keys(PROPS).sort());
    for (const url of Object.values(PROP_MODELS)) {
      const file = `public/${url}`;
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size).toBeLessThan(20_000);
    }
  });
});
