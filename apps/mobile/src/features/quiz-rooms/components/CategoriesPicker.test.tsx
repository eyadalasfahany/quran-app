import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { CategoriesPicker } from './CategoriesPicker';

const CATEGORIES = [
  { slug: 'seerah', name: 'السيرة' },
  { slug: 'fiqh', name: 'الفقه' },
];

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }),
}));

describe('CategoriesPicker', () => {
  it('shows every category on while the choice means all', async () => {
    await renderUi(<CategoriesPicker categories={CATEGORIES} onChange={() => undefined} selected={[]} testID="cats" />);
    expect(screen.getByTestId('cats-seerah').props.value).toBe(true);
    expect(screen.getByTestId('cats-fiqh').props.value).toBe(true);
  });

  it('switching one off narrows the choice to the rest', async () => {
    const onChange = jest.fn();
    await renderUi(<CategoriesPicker categories={CATEGORIES} onChange={onChange} selected={[]} testID="cats" />);
    fireEvent(screen.getByTestId('cats-fiqh'), 'valueChange', false);
    expect(onChange).toHaveBeenCalledWith(['seerah']);
  });
});
