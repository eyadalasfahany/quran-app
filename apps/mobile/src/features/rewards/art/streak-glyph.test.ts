import { sparkXml, streakStarXml } from './streak-glyph';

describe('streak glyphs', () => {
  it('draws the star and its centre in the given colours, at the given size', () => {
    const xml = streakStarXml('#111111', '#222222', 14);

    expect(xml).toContain('width="14" height="14"');
    expect(xml).toContain('fill="#111111"');
    expect(xml).toContain('fill="#222222"');
  });

  it('draws a four-pointed sparkle in the given colour', () => {
    expect(sparkXml('#333333')).toContain('fill="#333333"');
    expect(sparkXml('#333333')).toContain('<polygon');
  });
});
