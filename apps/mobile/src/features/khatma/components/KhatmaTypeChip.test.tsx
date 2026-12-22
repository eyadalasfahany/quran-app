import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { KhatmaTypeChip } from './KhatmaTypeChip';

describe('KhatmaTypeChip', () => {
  it.each([
    ['tilawah', 'تلاوة'],
    ['review', 'مراجعة'],
    ['tadabbur', 'تدبر'],
    ['listening', 'استماع'],
  ] as const)('names the %s type in Arabic', async (type, label) => {
    const view = await renderUi(<KhatmaTypeChip type={type} />);

    expect(view.getByText(label)).toBeOnTheScreen();
    expect(view.getByTestId('khatma-type-chip')).toBeOnTheScreen();
  });

  it.each(locales)('renders under %s', async (locale) => {
    const view = await renderUi(<KhatmaTypeChip type="tilawah" />, { locale });

    expect(view.getByTestId('khatma-type-chip')).toBeOnTheScreen();
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/khatma/components/KhatmaTypeChip.tsx')).toEqual([]);
  });
});
