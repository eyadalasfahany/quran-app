import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { NameSourceBlock } from './NameSourceBlock';

describe('NameSourceBlock', () => {
  it('shows «المصدر» as a header, the source line, and the note when present', async () => {
    const view = await renderUi(<NameSourceBlock note="ملاحظة" sourceLabel="القائمة: سنن الترمذي، الحديث ٣٥٠٧" />);

    expect(view.getByRole('header', { name: 'المصدر' })).toBeOnTheScreen();
    expect(view.getByText('القائمة: سنن الترمذي، الحديث ٣٥٠٧')).toBeOnTheScreen();
    expect(view.getByText('ملاحظة')).toBeOnTheScreen();
  });

  it.each(locales)('leaves the note out when null (%s)', async (locale) => {
    const view = await renderUi(<NameSourceBlock note={null} sourceLabel="label" />, { locale });
    expect(view.queryByText('ملاحظة')).toBeNull();
  });

  it.each(locales)('names the explanation\'s author and book when it has one (%s)', async (locale) => {
    const view = await renderUi(<NameSourceBlock meaningSource="مؤلف تجريبي، كتاب" note={null} sourceLabel="label" />, { locale });
    expect(view.getByTestId('name-source-block-meaning')).toHaveTextContent(/مؤلف تجريبي، كتاب/);
  });

  it('uses no raw colour values', () => {
    expect(featureComponentLiterals('features/names/components/NameSourceBlock.tsx')).toEqual([]);
  });
});
