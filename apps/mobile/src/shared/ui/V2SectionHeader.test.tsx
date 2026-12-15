import { fireEvent } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';
import { themes } from '@/core/theme';

import { V2SectionHeader } from './V2SectionHeader';

const theme = themes.light;

describe('V2SectionHeader', () => {
  it('renders the title as a header', async () => {
    const view = await renderUi(<V2SectionHeader title="اليوم" />);

    expect(view.getByRole('header', { name: 'اليوم' })).toBeOnTheScreen();
    expect(view.queryByRole('button')).toBeNull();
  });

  it('renders a gold action that is a button of at least 44 pt and calls onAction', async () => {
    const onAction = jest.fn();
    const view = await renderUi(<V2SectionHeader actionLabel="الكل" onAction={onAction} title="اليوم" />);
    const action = view.getByRole('button', { name: 'الكل' });

    expect(flatStyle(action.props.style).minHeight).toBe(theme.size.touchTarget);
    expect(theme.size.touchTarget).toBe(44);
    expect(flatStyle(view.getByText('الكل').props.style).color).toBe(theme.colors.gold);
    await fireEvent.press(action);
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('shows no action without both a label and a handler', async () => {
    const view = await renderUi(<V2SectionHeader actionLabel="الكل" title="اليوم" />);

    expect(view.queryByRole('button')).toBeNull();
  });

  it.each(locales)('renders under %s', async (locale) => {
    const view = await renderUi(<V2SectionHeader actionLabel="All" onAction={() => undefined} title="Today" />, {
      locale,
    });

    expect(view.getByRole('header', { name: 'Today' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'All' })).toBeOnTheScreen();
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('V2SectionHeader.tsx')).toEqual([]);
  });
});
