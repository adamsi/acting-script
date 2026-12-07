import { describe, expect, it } from 'vitest';
import { ADLER_ACTIONS, ADLER_GROUPS, makeGame, makeRound } from '../lib/actions-game';

describe('actions game', () => {
  it('has at least three Chubbuck actions in "לגרום לך ל..." for every Adler action, none repeated within an action', () => {
    for (const a of ADLER_ACTIONS) {
      expect(a.chubbuck.length).toBeGreaterThanOrEqual(3);
      expect(new Set(a.chubbuck).size).toBe(a.chubbuck.length);
      for (const text of a.chubbuck) expect(text).toMatch(/^לגרום לך ל/);
    }
    for (const a of ADLER_ACTIONS) expect(ADLER_GROUPS[a.group]).toBeDefined();
    expect(ADLER_ACTIONS).toHaveLength(29);
  });

  it('makes rounds of six different answers, three right, wrong ones from far groups', () => {
    for (let n = 0; n < 200; n++) {
      for (const action of ADLER_ACTIONS) {
        const r = makeRound(action);
        expect(r.options).toHaveLength(6);
        expect(new Set(r.options.map((o) => o.text)).size).toBe(6);
        const right = r.options.filter((o) => o.correct);
        expect(right).toHaveLength(3);
        for (const o of right) expect(action.chubbuck).toContain(o.text);
        for (const o of r.options.filter((o) => !o.correct)) {
          expect(action.chubbuck).not.toContain(o.text);
          // it comes from an action of a far group
          expect(ADLER_ACTIONS.some((a) => a.chubbuck.includes(o.text) && a.group !== action.group && ![a.group, action.group].sort().join().match(/^(0,4|1,2)$/))).toBe(true);
        }
      }
    }
  });

  it('makes a game of different actions', () => {
    const game = makeGame(10);
    expect(game).toHaveLength(10);
    expect(new Set(game.map((r) => r.action.name)).size).toBe(10);
    expect(makeGame(100)).toHaveLength(ADLER_ACTIONS.length);
  });
});
