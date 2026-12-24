import { readFileSync } from 'fs';
import { join } from 'path';

import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { TeamFlag } from './TeamFlag';

const HIDDEN = { includeHiddenElements: true } as const;

describe('TeamFlag', () => {
  it.each(['green', 'gold'] as const)('draws the %s team flag, hidden from screen readers', async (team) => {
    await renderUi(<TeamFlag team={team} testID="flag" />);
    const flag = screen.getByTestId('flag', HIDDEN);
    expect(flag.props.accessibilityElementsHidden).toBe(true);
    expect(flag.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('is not read out, so the team name beside it is the only label', async () => {
    await renderUi(<TeamFlag team="green" testID="flag" />);
    expect(screen.queryByRole('image')).toBeNull();
    expect(screen.queryByLabelText(/فريق/, HIDDEN)).toBeNull();
  });

  it('draws the same way in English, in LTR', async () => {
    await renderUi(<TeamFlag team="gold" testID="flag" />, { locale: 'en' });
    expect(screen.getByTestId('flag', HIDDEN).props.accessibilityElementsHidden).toBe(true);
  });

  it('uses no raw hex colour in its source', () => {
    expect(readFileSync(join(__dirname, 'TeamFlag.tsx'), 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
