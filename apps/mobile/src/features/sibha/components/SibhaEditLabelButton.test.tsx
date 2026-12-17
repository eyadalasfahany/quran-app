import { fireEvent } from '@testing-library/react-native';
import type { RefObject } from 'react';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { themes } from '@/core/theme';
import { flatStyle, renderUi } from '../../../../jest/render-ui';
import type { SibhaLabelInput } from './SibhaLabelField';
import { SibhaEditLabelButton } from './SibhaEditLabelButton';

function fakeInput() {
  const focus = jest.fn();
  const inputRef = { current: { focus } } as unknown as RefObject<SibhaLabelInput>;
  return { focus, inputRef };
}

describe('SibhaEditLabelButton', () => {
  it('is a labelled button in Arabic', async () => {
    const { inputRef } = fakeInput();
    const view = await renderUi(<SibhaEditLabelButton inputRef={inputRef} />);

    expect(view.getByRole('button', { name: 'تعديل التسمية' })).toBeOnTheScreen();
  });

  it('focuses the label field when pressed', async () => {
    const { focus, inputRef } = fakeInput();
    const view = await renderUi(<SibhaEditLabelButton inputRef={inputRef} />);

    await fireEvent.press(view.getByRole('button', { name: 'تعديل التسمية' }));

    expect(focus).toHaveBeenCalledTimes(1);
  });

  it('does not fail when the field is not mounted', async () => {
    const view = await renderUi(<SibhaEditLabelButton inputRef={{ current: null }} />);

    await fireEvent.press(view.getByRole('button', { name: 'تعديل التسمية' }));

    expect(view.getByRole('button', { name: 'تعديل التسمية' })).toBeOnTheScreen();
  });

  it('draws a 25 pt row with a touch area of at least 44 pt', async () => {
    const { inputRef } = fakeInput();
    const view = await renderUi(<SibhaEditLabelButton inputRef={inputRef} />);
    const button = view.getByRole('button', { name: 'تعديل التسمية' });
    const row = flatStyle(button.props.style).minHeight as number;

    expect(row).toBe(25);
    expect(row + button.props.hitSlop.top + button.props.hitSlop.bottom).toBeGreaterThanOrEqual(44);
  });

  it('reads Edit label in English', async () => {
    const { inputRef } = fakeInput();
    const view = await renderUi(<SibhaEditLabelButton inputRef={inputRef} />, { locale: 'en' });

    expect(view.getByRole('button', { name: 'Edit label' })).toBeOnTheScreen();
  });

  it('shows the words at 12 pt with a chevron after them', async () => {
    const { inputRef } = fakeInput();
    const view = await renderUi(<SibhaEditLabelButton inputRef={inputRef} />);

    expect(view.getByText('تعديل التسمية')).toBeOnTheScreen();
    expect(view.getByTestId('sibha-edit-label-icon', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(flatStyle(view.getByText('تعديل التسمية').props.style)).toMatchObject({ fontSize: 12 });
  });

  it.each([
    ['light', themes.light.colors.goldInk],
    ['dark', themes.dark.colors.gold],
  ] as const)('is gold in light and muted in dark, as Figma draws it (%s)', async (theme, colour) => {
    const view = await renderUi(<SibhaEditLabelButton inputRef={{ current: null }} />, { theme });

    expect(flatStyle(view.getByText('تعديل التسمية').props.style).color).toBe(colour);
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/sibha/components/SibhaEditLabelButton.tsx')).toEqual([]);
  });
});
