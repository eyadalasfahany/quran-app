import { Text } from 'react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import type { DuaPager } from '../data/category-pager';
import { DuaReaderPage } from './DuaReaderPage';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 20, left: 0, right: 0, top: 59 }),
}));

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
}));

// Fixture text only: no dua is written here.
const PAGER: DuaPager = {
  position: 2,
  total: 3,
  previousHref: '/duas/category/quran/0',
  nextHref: '/duas/category/quran/2',
};

describe('DuaReaderPage', () => {
  it.each(locales)('draws the header, the card and its actions (%s)', async (locale) => {
    const view = await renderUi(
      <DuaReaderPage
        actions={<Text>FIXTURE action</Text>}
        fraction={0.5}
        onClose={jest.fn()}
        progressText="FIXTURE progress"
        title="FIXTURE title"
      >
        <Text>FIXTURE text 1 — not a dua</Text>
      </DuaReaderPage>,
      { locale },
    );

    expect(view.getByTestId('scene-band', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByText('FIXTURE title')).toBeOnTheScreen();
    expect(view.getByText('FIXTURE progress')).toBeOnTheScreen();
    expect(view.getByText('FIXTURE text 1 — not a dua')).toBeOnTheScreen();
    expect(view.getByText('FIXTURE action')).toBeOnTheScreen();
  });

  it('lets the card fill the page when nothing follows it', async () => {
    const view = await renderUi(
      <DuaReaderPage fraction={0} onClose={jest.fn()} progressText="" title="FIXTURE title">
        <Text>FIXTURE text 1 — not a dua</Text>
      </DuaReaderPage>,
    );

    expect(flatStyle(view.getByTestId('reading-card').props.style).flexGrow).toBe(1);
  });

  it('draws the cards below the card, and the card then keeps its own height', async () => {
    const view = await renderUi(
      <DuaReaderPage below={<Text>FIXTURE note 1 — not a dua</Text>} fraction={0} onClose={jest.fn()} progressText="" title="FIXTURE title">
        <Text>FIXTURE text 1 — not a dua</Text>
      </DuaReaderPage>,
    );

    expect(view.getByText('FIXTURE note 1 — not a dua')).toBeOnTheScreen();
    expect(flatStyle(view.getByTestId('reading-card').props.style).flexGrow).toBe(0);
  });

  it('draws the status nodes, the text size control and the pager', async () => {
    const view = await renderUi(
      <DuaReaderPage
        fraction={0}
        onClose={jest.fn()}
        pager={PAGER}
        progressText=""
        status={<Text>FIXTURE status — not a dua</Text>}
        textSize={<Text>FIXTURE text size — not a dua</Text>}
        title="FIXTURE title"
      >
        <Text>FIXTURE text 1 — not a dua</Text>
      </DuaReaderPage>,
    );

    expect(view.getByText('FIXTURE status — not a dua')).toBeOnTheScreen();
    expect(view.getByText('FIXTURE text size — not a dua')).toBeOnTheScreen();
    expect(view.getByTestId('dua-pager-controls')).toBeOnTheScreen();
  });

  it('draws the header alone for a missing dua, with no card and no pager', async () => {
    const view = await renderUi(<DuaReaderPage fraction={0} onClose={jest.fn()} progressText="" title="FIXTURE title" />);

    expect(view.getByText('FIXTURE title')).toBeOnTheScreen();
    expect(view.queryByTestId('reading-card')).toBeNull();
    expect(view.queryByTestId('dua-pager-controls')).toBeNull();
  });

  it('has no raw colours', () => {
    expect(featureComponentLiterals('features/duas/components/DuaReaderPage.tsx')).toEqual([]);
  });
});
