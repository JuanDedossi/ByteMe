import { describe, expect, it } from 'vitest';
import { escapeRegExp, exactNamePattern } from './normalize';

describe('escapeRegExp', () => {
  it('escapes regex metacharacters', () => {
    expect(escapeRegExp('a.*b')).toBe('a\\.\\*b');
    expect(escapeRegExp('x+y?')).toBe('x\\+y\\?');
    expect(escapeRegExp('(c)')).toBe('\\(c\\)');
  });

  it('leaves plain text untouched', () => {
    expect(escapeRegExp('Azúcar común')).toBe('Azúcar común');
  });
});

describe('exactNamePattern', () => {
  it('anchors the escaped name for exact matching', () => {
    expect(exactNamePattern('Tortilla')).toBe('^Tortilla$');
    expect(exactNamePattern('Café (molido)')).toBe('^Café \\(molido\\)$');
  });

  it('matches the name literally — metacharacters are not wildcards', () => {
    const re = new RegExp(exactNamePattern('a.*b'), 'i');
    expect(re.test('a.*b')).toBe(true);
    expect(re.test('axxb')).toBe(false); // '.*' must not act as a wildcard
    expect(re.test('xa.*bx')).toBe(false); // anchored: no partial match
  });

  it('keeps the case-insensitive exact-match semantics used by duplicate checks', () => {
    const re = new RegExp(exactNamePattern('tortilla'), 'i');
    expect(re.test('TORTILLA')).toBe(true);
    expect(re.test('tortilla de papa')).toBe(false);
  });
});
