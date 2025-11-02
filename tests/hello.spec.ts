import { describe, it, expect } from 'vitest';
import { hello } from '../src/index';

describe('hello', () => {
  it('greets the provided name', () => {
    expect(hello('world')).toBe('Hello, world');
  });
});

