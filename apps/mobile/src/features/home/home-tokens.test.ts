import { readdirSync } from 'node:fs';

import { rawColorLiteralsInFeature } from '../../../jest/feature-ui-source';

// Home's components and hero use theme tokens, as shared/ui does (ADR 0116).
const files = readdirSync('src/features/home/components')
  .filter((file) => /^[A-Z]\w*\.tsx$/.test(file) && !/\.test\.tsx$/.test(file));

describe('home components', () => {
  it.each(files)('keeps raw colour literals out of %s', (file) => {
    expect(rawColorLiteralsInFeature(`src/features/home/components/${file}`)).toEqual([]);
  });
});
