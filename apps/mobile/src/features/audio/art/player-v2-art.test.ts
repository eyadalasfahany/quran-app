import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { PLAYER_PATTERN_SVG } from './player-v2-art';

describe('player ornament', () => {
  it('is the pattern.svg bytes, unchanged', () => {
    const source = readFileSync(join(process.cwd(), '../../design-assets/player-v2/pattern.svg'), 'utf8');

    expect(PLAYER_PATTERN_SVG).toBe(source);
  });
});
