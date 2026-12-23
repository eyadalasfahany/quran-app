import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { themes } from '@/core/theme';
import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { SibhaEditLabelButton } from './SibhaEditLabelButton';

describe('SibhaEditLabelButton', () => {
  it('reads Add label, as a button, when there is no label', async () => {
    const view = await renderUi(<SibhaEditLabelButton hasLabel={false} onPress={jest.fn()} />);

    expect(view.getByRole('button', { name: 'أضف تسمية' })).toBeOnTheScreen();
    expect(view.getByText('أضف تسمية')).toBeOnTheScreen();
  });

  it('reads Edit, as a button, when there is a label', async () => {
    const view = await renderUi(<SibhaEditLabelButton hasLabel onPress={jest.fn()} />);

    expect(view.getByRole('button', { name: 'تعديل' })).toBeOnTheScreen();
    expect(view.getByText('تعديل')).toBeOnTheScreen();
  });

  it('calls onPress when pressed, with or without a label', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<SibhaEditLabelButton hasLabel={false} onPress={onPress} />);

    await fireEvent.press(view.getByTestId('sibha-edit-label'));
    expect(onPress).toHaveBeenCalledTimes(1);

    const edit = await renderUi(<SibhaEditLabelButton hasLabel onPress={onPress} />);
    await fireEvent.press(edit.getByRole('button', { name: 'تعديل' }));
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  it('draws a 36 pt pill when empty and a 32 pt pill under a label, each with a touch area of 44 pt', async () => {
    const empty = await renderUi(<SibhaEditLabelButton hasLabel={false} onPress={jest.fn()} />);
    const emptyButton = empty.getByRole('button', { name: 'أضف تسمية' });
    expect(flatStyle(emptyButton.props.style).height).toBe(36);
    expect(36 + emptyButton.props.hitSlop.top + emptyButton.props.hitSlop.bottom).toBe(44);

    const filled = await renderUi(<SibhaEditLabelButton hasLabel onPress={jest.fn()} />);
    const filledButton = filled.getByRole('button', { name: 'تعديل' });
    expect(flatStyle(filledButton.props.style).height).toBe(32);
    expect(32 + filledButton.props.hitSlop.top + filledButton.props.hitSlop.bottom).toBe(44);
  });

  it('shows a plus before Add label and a pencil before Edit', async () => {
    const empty = await renderUi(<SibhaEditLabelButton hasLabel={false} onPress={jest.fn()} />);
    expect(empty.getByTestId('sibha-edit-label-icon', { includeHiddenElements: true }).props.children.props.name).toEqual({
      ios: 'plus',
      android: 'add',
    });

    const filled = await renderUi(<SibhaEditLabelButton hasLabel onPress={jest.fn()} />);
    expect(filled.getByTestId('sibha-edit-label-icon', { includeHiddenElements: true }).props.children.props.name).toEqual({
      ios: 'pencil',
      android: 'edit',
    });
  });

  it('reads Add label and Edit in English', async () => {
    const add = await renderUi(<SibhaEditLabelButton hasLabel={false} onPress={jest.fn()} />, { locale: 'en' });
    expect(add.getByRole('button', { name: 'Add label' })).toBeOnTheScreen();

    const edit = await renderUi(<SibhaEditLabelButton hasLabel onPress={jest.fn()} />, { locale: 'en' });
    expect(edit.getByRole('button', { name: 'Edit' })).toBeOnTheScreen();
  });

  it.each([
    ['light', themes.light.colors.goldInk],
    ['dark', themes.dark.colors.gold],
  ] as const)('is gold in light and muted in dark, as Figma draws it (%s)', async (theme, colour) => {
    const view = await renderUi(<SibhaEditLabelButton hasLabel={false} onPress={jest.fn()} />, { theme });

    expect(flatStyle(view.getByText('أضف تسمية').props.style).color).toBe(colour);
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/sibha/components/SibhaEditLabelButton.tsx')).toEqual([]);
  });
});
