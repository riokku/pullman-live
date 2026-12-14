import { describe, expect, it } from 'vitest';
import { LITTER_BIN_BREAK_SPEED } from '../src/drive/smashables';
import { Scenery } from '../src/drive/scenery';

describe("downtown's litter bins in drive mode", () => {
  const scenery = new Scenery({ kinds: [] }, [{ kind: 'litterBin', x: 3, z: 4, heading: 0, shade: 0 }], () => 0);

  it('joins the things the car can knock over, taking more of a hit than a fence', () => {
    const [bin] = [...scenery.near(3, 4)];
    expect(bin).toMatchObject({ kind: 'prop', prop: 'litterBin', breakAt: LITTER_BIN_BREAK_SPEED, standing: true });
    expect(scenery.propCounts.litterBin).toBe(1);
  });

  it('stands back up when the driving stops', () => {
    const [bin] = [...scenery.near(3, 4)];
    scenery.knock(bin, 0, 4, 1, 0, 8);
    expect(bin.standing).toBe(false);
    scenery.putEverythingBack();
    expect(bin.standing).toBe(true);
  });
});
