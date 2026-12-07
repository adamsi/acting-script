import { describe, expect, it } from 'vitest';
import { ADLER_ACTIONS, ADLER_GROUPS, makeGame, makeRound } from '../lib/actions-game';

describe('actions game', () => {
  it('has three Chubbuck actions in "לגרום לך ל..." for every Adler action, none repeated', () => {
    const all = ADLER_ACTIONS.flatMap((a) => a.chubbuck);
    for (const text of all) expect(text).toMatch(/^לגרום לך ל/);
    expect(new Set(all).size).toBe(all.length);
    for (const a of ADLER_ACTIONS) expect(ADLER_GROUPS[a.group]).toBeDefined();
    expect(ADLER_ACTIONS).toHaveLength(29);
  });

  it('makes rounds of six different answers, three right, wrong ones from far groups', () => {
    for (let n = 0; n < 200; n++) {
      for (const action of ADLER_ACTIONS) {
        const r = makeRound(action);
        expect(r.options).toHaveLength(6);
        expect(new Set(r.options.map((o) => o.text)).size).toBe(6);
        expect(r.options.filter((o) => o.correct).map((o) => o.text).sort()).toEqual([...action.chubbuck].sort());
        for (const o of r.options.filter((o) => !o.correct)) {
          const from = ADLER_ACTIONS.find((a) => a.chubbuck.includes(o.text))!;
          expect(from.group).not.toBe(action.group);
          expect([from.group, action.group].sort().join()).not.toMatch(/^(0,4|1,2)$/);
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
