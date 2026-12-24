import { describe, expect, it } from 'vitest';
import { discover, EMPTY_DISCOVERY } from '@/data/discovery';

describe('Discovery checklist', () => {
  it('records inspecting a planet without completing other discoveries', () => {
    expect(discover(EMPTY_DISCOVERY, 'planet')).toEqual({ planet: true, compare: false, collapse: false });
  });
  it('records comparison independently of inspection', () => {
    expect(discover(EMPTY_DISCOVERY, 'compare')).toEqual({ planet: false, compare: true, collapse: false });
  });
  it('records a completed collapse without losing earlier progress', () => {
    const earlier = discover(EMPTY_DISCOVERY, 'planet');
    expect(discover(earlier, 'collapse')).toEqual({ planet: true, compare: false, collapse: true });
    expect(earlier.collapse).toBe(false);
  });
});