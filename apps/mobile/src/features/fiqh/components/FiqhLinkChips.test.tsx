// Frame FiqhChatAnswerLinks (screens/frames/fiqh).
import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';
import type { FiqhQuoteLink } from '../api/fiqh-api';
import type { TextLink } from '../utils/quoteLinks';

import { FiqhLinkChips } from './FiqhLinkChips';

// Placeholder payloads and labels only (ADR 0106).
const VERSE: FiqhQuoteLink = { kind: 'ayah', start: 0, end: 2, verse_key: '1:1', collection: null, hadith_number: null };
const HADITH: FiqhQuoteLink = { kind: 'hadith', start: 3, end: 5, verse_key: null, collection: 'bukhari', hadith_number: '1' };

function item(link: FiqhQuoteLink, label: string): TextLink {
  return { start: link.start + 1, end: link.end + 1, link, label };
}

const VERSE_LABEL = 'آية · فصل تجريبي ١';
const HADITH_LABEL = 'حديث · كتاب تجريبي ١';

describe('FiqhLinkChips', () => {
  it('renders nothing when there are no links (old answers)', async () => {
    const view = await renderUi(<FiqhLinkChips links={[]} onOpen={() => undefined} testID="chips" />);

    expect(view.queryByTestId('chips')).toBeNull();
    expect(view.queryByRole('button')).toBeNull();
  });

  it('renders one button per link, in order', async () => {
    const view = await renderUi(
      <FiqhLinkChips links={[item(VERSE, VERSE_LABEL), item(HADITH, HADITH_LABEL)]} onOpen={() => undefined} testID="chips" />,
    );

    expect(view.getAllByRole('button').map((button) => button.props.accessibilityLabel)).toEqual([VERSE_LABEL, HADITH_LABEL]);
  });

  it('shows one button for a target that the quote gives twice', async () => {
    const view = await renderUi(
      <FiqhLinkChips links={[item(VERSE, VERSE_LABEL), item(VERSE, VERSE_LABEL)]} onOpen={() => undefined} />,
    );

    expect(view.getAllByRole('button')).toHaveLength(1);
  });

  it('calls onOpen with the link of the pressed button', async () => {
    const onOpen = jest.fn();
    const view = await renderUi(
      <FiqhLinkChips links={[item(VERSE, VERSE_LABEL), item(HADITH, HADITH_LABEL)]} onOpen={onOpen} />,
    );

    fireEvent.press(view.getByRole('button', { name: HADITH_LABEL }));

    expect(onOpen).toHaveBeenCalledWith(HADITH);
  });

  it('lays the buttons out in a wrapping row with the frame gaps', async () => {
    const view = await renderUi(<FiqhLinkChips links={[item(VERSE, VERSE_LABEL)]} onOpen={() => undefined} testID="chips" />);

    const style = flatStyle(view.getByTestId('chips').props.style);
    expect(style.flexDirection).toBe('row');
    expect(style.flexWrap).toBe('wrap');
    expect(style.columnGap).toBe(8);
    expect(style.rowGap).toBe(4);
  });

  it('renders in English as well', async () => {
    const view = await renderUi(<FiqhLinkChips links={[item(VERSE, 'Verse · Test 1')]} onOpen={() => undefined} />, {
      locale: 'en',
    });

    expect(view.getByRole('button', { name: 'Verse · Test 1' })).toBeOnTheScreen();
  });

  it('draws in theme tokens, not raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhLinkChips.tsx')).toEqual([]);
  });
});
