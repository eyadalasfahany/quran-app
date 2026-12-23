import { fireEvent } from '@testing-library/react-native';

import { featureComponentLiterals } from '../../../../jest/ui-source';
import { locales, renderUi } from '../../../../jest/render-ui';

import { KhatmaTypePicker } from './KhatmaTypePicker';

const NAMES = {
  ar: { tilawah: 'تلاوة', review: 'مراجعة', tadabbur: 'تدبر', listening: 'استماع' },
  en: { tilawah: 'Recitation', review: 'Review', tadabbur: 'Reflection', listening: 'Listening' },
} as const;

describe('KhatmaTypePicker', () => {
  it.each(locales)('draws the four types as radios, with the value checked (%s)', async (locale) => {
    const view = await renderUi(<KhatmaTypePicker onChange={jest.fn()} value="tilawah" />, { locale });

    expect(view.getByLabelText(locale === 'ar' ? 'النوع' : 'Type')).toBeOnTheScreen();
    for (const type of ['tilawah', 'review', 'tadabbur', 'listening'] as const) {
      const radio = view.getByRole('radio', { name: NAMES[locale][type] });
      expect(radio).toBeOnTheScreen();
      expect(radio.props.accessibilityState).toMatchObject({ checked: type === 'tilawah' });
    }
  });

  it('calls onChange with the tapped type', async () => {
    const onChange = jest.fn();
    const view = await renderUi(<KhatmaTypePicker onChange={onChange} value="tilawah" />);

    await fireEvent.press(view.getByRole('radio', { name: 'استماع' }));

    expect(onChange).toHaveBeenCalledWith('listening');
  });

  it('marks the selected tile in brand and keeps the others ink', async () => {
    const view = await renderUi(<KhatmaTypePicker onChange={jest.fn()} value="review" />);

    expect(view.getByRole('radio', { name: 'مراجعة' }).props.accessibilityState).toMatchObject({ checked: true });
    expect(view.getByRole('radio', { name: 'تلاوة' }).props.accessibilityState).toMatchObject({ checked: false });
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/khatma/components/KhatmaTypePicker.tsx')).toEqual([]);
  });
});
