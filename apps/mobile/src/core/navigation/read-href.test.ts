import { readHref } from './read-href';

describe('readHref', () => {
  it('builds the reader route for a verse key', () => {
    expect(readHref('2:255')).toBe('/read/2:255');
    expect(readHref('1:1')).toBe('/read/1:1');
  });
});
