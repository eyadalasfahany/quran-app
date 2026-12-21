import { screen } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { themes } from '@/core/theme';

import { ReciterUnavailableRow } from './ReciterUnavailableRow';

const colors = themes.light.colors;
// Placeholder name and label: no reciter names in tests.
const NAME = 'FIXTURE reciter 1 — not a name';
const LABEL = 'FIXTURE unavailable label 1';

describe('ReciterUnavailableRow', () => {
  it('shows the label under the name', async () => {
    await renderUi(<ReciterUnavailableRow label={LABEL} letter="ف" name={NAME} />);
    expect(screen.getByText(NAME)).toBeTruthy();
    expect(screen.getByText(LABEL)).toBeTruthy();
  });

  it('has no button', async () => {
    await renderUi(<ReciterUnavailableRow label={LABEL} letter="ف" name={NAME} />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('is disabled, and its label joins the name and the label', async () => {
    await renderUi(<ReciterUnavailableRow label={LABEL} letter="ف" name={NAME} testID="row" />);
    const row = screen.getByLabelText(`${NAME}، ${LABEL}`);
    expect(row.props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('draws the name and label in the muted ink, and the tile letter muted too', async () => {
    const view = await renderUi(<ReciterUnavailableRow label={LABEL} letter="ف" name={NAME} />);
    expect(flatStyle(view.getByText(NAME).props.style).color).toBe(colors.inkMuted);
    expect(flatStyle(view.getByText(LABEL).props.style).color).toBe(colors.inkMuted);
    expect(flatStyle(view.getByText('ف', { includeHiddenElements: true }).props.style).color).toBe(colors.inkMuted);
  });

  it.each(locales)('renders in %s with the same structure', async (locale) => {
    await renderUi(<ReciterUnavailableRow label={LABEL} letter="ف" name={NAME} testID="row" />, { locale });
    expect(screen.getByTestId('row')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('keeps raw colour literals out of the component file', () => {
    expect(featureComponentLiterals('features/audio/components/ReciterUnavailableRow.tsx')).toEqual([]);
  });
});
