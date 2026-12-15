import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { PLAYER_AVATAR_SVG, PLAYER_PATTERN_SVG, PLAYER_SCRUB_THUMB_SVG } from './player-v2-art';

describe('player ornament', () => {
  it('is the pattern.svg bytes, unchanged', () => {
    const source = readFileSync(join(process.cwd(), '../../design-assets/player-v2/pattern.svg'), 'utf8');

    expect(PLAYER_PATTERN_SVG).toBe(source);
  });

  it('is the scrub-thumb.svg bytes, unchanged', () => {
    const source = readFileSync(join(process.cwd(), '../../design-assets/player-v2/scrub-thumb.svg'), 'utf8');

    expect(PLAYER_SCRUB_THUMB_SVG).toBe(source);
  });

  it('is the avatar.svg bytes, unchanged', () => {
    const source = readFileSync(join(process.cwd(), '../../design-assets/player-v2/avatar.svg'), 'utf8');

    expect(PLAYER_AVATAR_SVG).toBe(source);
  });
});
