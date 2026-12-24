import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { AvatarStack } from './AvatarStack';

describe('AvatarStack', () => {
  it('draws every member, hidden from a screen reader', async () => {
    await renderUi(<AvatarStack members={[{ seat: 1, icon: 'crescent' }, { seat: 4, icon: 'star' }]} surface="#ffffff" testID="stack" />);
    expect(screen.queryByTestId('stack')).toBeNull();
    expect(screen.getByTestId('stack-1', { includeHiddenElements: true })).toHaveStyle({ height: 28, width: 28 });
    expect(screen.getByTestId('stack-4', { includeHiddenElements: true })).toBeTruthy();
  });

  it('wraps on to another line, and overlaps from the reading start in both directions', async () => {
    await renderUi(<AvatarStack members={[{ seat: 1, icon: 'crescent' }]} overlap={10} size={38} surface="#ffffff" testID="stack" />, { locale: 'en' });
    expect(screen.getByTestId('stack', { includeHiddenElements: true })).toHaveStyle({ flexWrap: 'wrap', paddingStart: 10 });
  });
});
