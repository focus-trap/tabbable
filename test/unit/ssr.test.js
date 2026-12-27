/**
 * @jest-environment node
 */

describe('SSR', () => {
  it('loads without a DOM', () => {
    expect(typeof window).toBe('undefined');
    expect(() => require('../../src/index.js')).not.toThrow();
  });
});
