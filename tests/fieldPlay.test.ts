import { describe, expect, it } from 'vitest';
import { FIELD, FieldGame, kickOff, nextPlay } from '../src/fieldPlay';
import { seededRandom } from '../src/random';

describe('the plays', () => {
  it('go down by down, turn over after four, and score by crossing the line', () => {
    const random = seededRandom(5);
    let drive = kickOff(true), scores = 0, turnovers = 0;
    for (let i = 0; i < 2000; i++) {
      const play = nextPlay(drive, random), { from, next } = play;
      expect(from.down).toBeGreaterThanOrEqual(1);
      expect(from.down).toBeLessThanOrEqual(4);
      expect(from.at).toBeLessThan(FIELD.goal);
      expect(from.at).toBeGreaterThan(-FIELD.goal);
      if (play.touchdown) { scores++; expect(from.at + play.gain).toBeGreaterThanOrEqual(FIELD.goal); expect(next.home).toBe(!from.home); } else if (next.home !== from.home) { turnovers++; expect(from.down).toBe(4); expect(next.way).toBe(-from.way); }
      drive = next;
    }
    expect(scores).toBeGreaterThan(60);
    expect(turnovers).toBeGreaterThan(20);
  });
});

describe('the game on the field', () => {
  it('has everyone on the field, moving no faster than a person can, and never jumping', () => {
    const game = new FieldGame(seededRandom(9)), dt = 1 / 30;
    let fastest = 0, joyful = 0, tackles = 0;
    for (let i = 0; i < 30 * 600; i++) {
      const before = game.players.map((p) => ({ ...p })), ball = { ...game.ball };
      game.update(dt);
      game.players.forEach((p, n) => {
        fastest = Math.max(fastest, Math.hypot(p.x - before[n].x, p.z - before[n].z) / dt);
        expect(Math.abs(p.x - FIELD.x)).toBeLessThan(FIELD.goal + 9.2);
        expect(Math.abs(p.z - FIELD.z)).toBeLessThanOrEqual(FIELD.side + 0.01);
      });
      // (The ball's brought back to the line, or thrown by the other side, between plays.)
      if (game.ball.held === null && ball.held === null && game.ball.y > 0.2) expect(Math.hypot(game.ball.x - ball.x, game.ball.z - ball.z)).toBeLessThan(2);
      if (game.joy > 0.8) joyful++;
      if (game.players.some((p) => p.down === 1)) tackles++;
    }
    expect(fastest).toBeLessThan(11.5);
    expect(joyful).toBeGreaterThan(0);
    expect(tackles).toBeGreaterThan(100);
  });
});
