import { screen } from '@testing-library/react-native';

import { locales, renderUi, flatStyle } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { themes } from '@/core/theme';

import { ReciterGroupHeader } from './ReciterGroupHeader';

const colors = themes.light.colors;
// Placeholder title and count: no riwayah name is typed into tests.
const TITLE = 'FIXTURE group title 1';
const COUNT = '٣';

describe('ReciterGroupHeader', () => {
  it('renders the title and the count', async () => {
    await renderUi(<ReciterGroupHeader countLabel={COUNT} title={TITLE} />);
    expect(screen.getByText(TITLE)).toBeTruthy();
    expect(screen.getByText(COUNT)).toBeTruthy();
  });

  it('is a header whose label joins the title and the count', async () => {
    await renderUi(<ReciterGroupHeader countLabel={COUNT} testID="group-header" title={TITLE} />);
    const header = screen.getByRole('header', { name: `${TITLE}، ${COUNT}` });
    expect(header.props.testID).toBe('group-header');
  });

  it('draws the muted ink by default, and the colour the caller passes', async () => {
    const muted = await renderUi(<ReciterGroupHeader countLabel={COUNT} title={TITLE} />);
    expect(flatStyle(muted.getByText(TITLE).props.style).color).toBe(colors.inkMuted);

    const brand = await renderUi(<ReciterGroupHeader color={colors.brand} countLabel={COUNT} title={TITLE} />);
    expect(flatStyle(brand.getByText(TITLE).props.style).color).toBe(colors.brand);
  });

  it('uses the caption style at weight 600, with no fontWeight set', async () => {
    const view = await renderUi(<ReciterGroupHeader countLabel={COUNT} title={TITLE} />);
    expect(view.getByText(TITLE).props.dynamicTypeRamp).toBe('footnote');
    expect(flatStyle(view.getByText(TITLE).props.style).fontWeight).toBeUndefined();
  });

  it.each(locales)('renders the same header in %s', async (locale) => {
    await renderUi(<ReciterGroupHeader countLabel={COUNT} title={TITLE} />, { locale });
    expect(screen.getByRole('header', { name: `${TITLE}، ${COUNT}` })).toBeTruthy();
  });

  it('keeps raw colour literals out of the component file', () => {
    expect(featureComponentLiterals('features/audio/components/ReciterGroupHeader.tsx')).toEqual([]);
  });
});
