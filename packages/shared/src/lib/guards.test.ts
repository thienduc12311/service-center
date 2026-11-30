import { describe, expect, it } from 'vitest';
import { isOneOf } from './guards.js';

const COLOURS = ['red', 'green'] as const;

describe('isOneOf', () => {
  it('accepts a listed value', () => {
    expect(isOneOf(COLOURS, 'green')).toBe(true);
  });

  it('rejects an unlisted value, including a different case', () => {
    expect(isOneOf(COLOURS, 'blue')).toBe(false);
    expect(isOneOf(COLOURS, 'Red')).toBe(false);
  });
});
