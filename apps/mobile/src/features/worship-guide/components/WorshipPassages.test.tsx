import { screen } from '@testing-library/react-native';

import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import type { SourcePassage } from '../data/sourceTexts';

import { WorshipPassages } from './WorshipPassages';

// Placeholder words only: the component renders whatever passages it is given.
const PASSAGES: readonly SourcePassage[] = [
  { arabic: 'FIXTURE passage 1 — not a ruling' },
  { arabic: 'FIXTURE passage 2 — not a ruling', gap: true },
  { arabic: 'FIXTURE passage 3 — not a ruling' },
];

describe('WorshipPassages', () => {
  it('shows every passage in order', async () => {
    await renderUi(<WorshipPassages passages={PASSAGES} />);

    expect(screen.getByTestId('worship-passages')).toBeOnTheScreen();
    expect(screen.getByTestId('worship-passages-0')).toHaveTextContent('FIXTURE passage 1 — not a ruling');
    expect(screen.getByTestId('worship-passages-1')).toHaveTextContent('FIXTURE passage 2 — not a ruling');
    expect(screen.getByTestId('worship-passages-2')).toHaveTextContent('FIXTURE passage 3 — not a ruling');
  });

  it('marks a passage that follows omitted text with a hidden ellipsis before it', async () => {
    await renderUi(<WorshipPassages passages={PASSAGES} />);

    const gap = screen.getByTestId('worship-passages-gap-1', { includeHiddenElements: true });
    expect(gap).toHaveTextContent('…');
    expect(gap).toHaveProp('accessibilityElementsHidden', true);
    expect(screen.queryByTestId('worship-passages-gap-0')).toBeNull();
    expect(screen.queryByTestId('worship-passages-gap-2')).toBeNull();
  });

  it('sets each passage to right-to-left writing with the body line height', async () => {
    await renderUi(<WorshipPassages passages={PASSAGES} />);

    const style = flatStyle(screen.getByTestId('worship-passages-0').props.style);
    expect(style.writingDirection).toBe('rtl');
    expect(style.lineHeight).toBe(28);
  });

  it('keeps the same passages in English', async () => {
    await renderUi(<WorshipPassages passages={PASSAGES} />, { locale: 'en' });

    expect(screen.getByTestId('worship-passages-1')).toHaveTextContent('FIXTURE passage 2 — not a ruling');
    expect(screen.getByTestId('worship-passages-gap-1', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('shows nothing for an empty list', async () => {
    await renderUi(<WorshipPassages passages={[]} />);

    expect(screen.getByTestId('worship-passages')).toBeOnTheScreen();
    expect(screen.queryByTestId('worship-passages-0')).toBeNull();
  });

  it('uses the testID it is given', async () => {
    await renderUi(<WorshipPassages passages={PASSAGES} testID="fixture-passages" />);

    expect(screen.getByTestId('fixture-passages')).toBeOnTheScreen();
    expect(screen.getByTestId('fixture-passages-0')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/worship-guide/components/WorshipPassages.tsx')).toEqual([]);
  });
});
