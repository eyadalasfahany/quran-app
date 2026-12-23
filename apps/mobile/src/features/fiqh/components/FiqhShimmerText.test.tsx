// Production fiqh tab (ADR 0109).
import { fireEvent } from '@testing-library/react-native';
import { Text } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { renderUi } from '../../../../jest/render-ui';

import { FiqhShimmerText } from './FiqhShimmerText';

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof import('react-native-reanimated')>('react-native-reanimated');
  return { __esModule: true, ...actual, default: actual.default, useReducedMotion: jest.fn(() => false) };
});

const layout = { nativeEvent: { layout: { width: 300, height: 24, x: 0, y: 0 } } };

describe('FiqhShimmerText', () => {
  beforeEach(() => {
    jest.mocked(useReducedMotion).mockReturnValue(false);
  });

  it('draws the bright copies (hidden from screen readers) once it knows its width', async () => {
    const view = await renderUi(<FiqhShimmerText active base={<Text>أ</Text>} bright={<Text>ب</Text>} />);
    expect(view.queryAllByText('ب', { includeHiddenElements: true })).toHaveLength(0);

    await fireEvent(view.getByTestId('fiqh-shimmer'), 'layout', layout);

    expect(view.getByText('أ')).toBeOnTheScreen();
    expect(view.queryAllByText('ب', { includeHiddenElements: true })).toHaveLength(2);
    expect(view.queryByText('ب')).toBeNull(); // not exposed to accessibility
  });

  it('shows only the base text when inactive', async () => {
    const view = await renderUi(<FiqhShimmerText active={false} base={<Text>أ</Text>} bright={<Text>ب</Text>} />);
    await fireEvent(view.getByTestId('fiqh-shimmer'), 'layout', layout);

    expect(view.queryAllByText('ب', { includeHiddenElements: true })).toHaveLength(0);
  });

  it('stays still under Reduce Motion', async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    const view = await renderUi(<FiqhShimmerText active base={<Text>أ</Text>} bright={<Text>ب</Text>} />);
    await fireEvent(view.getByTestId('fiqh-shimmer'), 'layout', layout);

    expect(view.queryAllByText('ب', { includeHiddenElements: true })).toHaveLength(0);
  });
});
