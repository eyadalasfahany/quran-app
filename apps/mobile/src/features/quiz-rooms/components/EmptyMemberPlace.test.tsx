import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { EmptyMemberPlace } from './EmptyMemberPlace';

const HIDDEN = { includeHiddenElements: true };

describe('EmptyMemberPlace', () => {
  it('is a dashed circle hidden from a screen reader', async () => {
    await renderUi(<EmptyMemberPlace testID="free" />);
    const place = screen.getByTestId('free', HIDDEN);
    expect(place.props.accessibilityElementsHidden).toBe(true);
    expect(place.props.style).toEqual(expect.objectContaining({ borderStyle: 'dashed', borderRadius: 25 }));
  });

  it('renders in English too', async () => {
    await renderUi(<EmptyMemberPlace testID="free" />, { locale: 'en' });
    expect(screen.getByTestId('free', HIDDEN)).toBeTruthy();
  });
});
