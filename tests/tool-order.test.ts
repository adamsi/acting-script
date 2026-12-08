import { describe, expect, it } from 'vitest';
import { moveTool, orderTools } from '../lib/tool-order';

describe('tool order', () => {
  const d = ['studio', 'learn', 'chubbuck', 'arc'];
  it('keeps the default order until the user arranges it', () => {
    expect(orderTools(d, null)).toEqual(d);
  });
  it('follows the saved order, drops tools that are gone, and puts new ones after their default neighbour', () => {
    expect(orderTools(d, ['arc', 'learn', 'gone', 'studio'])).toEqual(['arc', 'learn', 'chubbuck', 'studio']);
    expect(orderTools([...d, 'game'], ['arc', 'learn', 'chubbuck', 'studio'])).toEqual(['arc', 'game', 'learn', 'chubbuck', 'studio']);
    expect(orderTools(['new', ...d], ['arc', 'learn', 'chubbuck', 'studio'])).toEqual(['new', 'arc', 'learn', 'chubbuck', 'studio']);
  });
  it('moves a tool to another one\'s place', () => {
    expect(moveTool(d, 'arc', 'studio')).toEqual(['arc', 'studio', 'learn', 'chubbuck']);
    expect(moveTool(d, 'studio', 'chubbuck')).toEqual(['learn', 'chubbuck', 'studio', 'arc']);
  });
});
