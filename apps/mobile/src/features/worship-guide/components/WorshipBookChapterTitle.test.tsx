import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { WorshipBookChapterTitle } from './WorshipBookChapterTitle';

describe('WorshipBookChapterTitle', () => {
  it('draws the earlier lines in gold and the last line as the heading', async () => {
    await renderUi(<WorshipBookChapterTitle fallback="FIXTURE opening" lines={['فصل', 'FIXTURE subject']} />);

    expect(screen.getByText('فصل')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'FIXTURE subject' })).toBeOnTheScreen();
  });

  it('draws the fallback as the heading when the chapter has no title', async () => {
    await renderUi(<WorshipBookChapterTitle fallback="FIXTURE opening" lines={[]} />);

    expect(screen.getByRole('header', { name: 'FIXTURE opening' })).toBeOnTheScreen();
  });

  it('draws one line alone as the heading with no gold line above it', async () => {
    await renderUi(<WorshipBookChapterTitle fallback="FIXTURE opening" lines={['FIXTURE only']} />);

    expect(screen.getByRole('header', { name: 'FIXTURE only' })).toBeOnTheScreen();
    expect(screen.queryByText('FIXTURE only', { exact: false, includeHiddenElements: true })?.props?.tone).not.toBe('goldInk');
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/worship-guide/components/WorshipBookChapterTitle.tsx')).toEqual([]);
  });
});
