import { screen } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { press } from '../../../../jest/azkar-ui-fixtures';
import { physicalSides, testIdsInOrder } from '../../../../jest/hadith-ui-fixtures';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { HadithReaderHeader } from './HadithReaderHeader';

const TEST_ID = 'hadith-reader-header';

function renderHeader(over: { saved?: boolean; locale?: 'ar' | 'en'; shareable?: boolean; textSizeOpen?: boolean } = {}) {
  const callbacks = { onBack: jest.fn(), onToggleSave: jest.fn(), onTextSize: jest.fn(), onShare: jest.fn() };
  return renderUi(
    <HadithReaderHeader
      bookTitle="[اسم الكتاب]"
      collectionTitle="[اسم المجموعة]"
      onBack={callbacks.onBack}
      onShare={callbacks.onShare}
      onTextSize={callbacks.onTextSize}
      onToggleSave={callbacks.onToggleSave}
      saved={over.saved ?? false}
      shareable={over.shareable ?? true}
      textSizeOpen={over.textSizeOpen ?? false}
    />,
    { locale: over.locale ?? 'ar' },
  ).then(() => callbacks);
}

describe('HadithReaderHeader', () => {
  it.each(locales)('renders in Arabic and English (%s)', async (locale) => {
    await renderHeader({ locale });
    expect(screen.getByTestId(`${TEST_ID}-back`)).toBeOnTheScreen();
    expect(screen.getByTestId(`${TEST_ID}-title`)).toBeOnTheScreen();
  });

  it('shows the collection as the title and the book as the subtitle', async () => {
    await renderHeader();
    expect(screen.getByTestId(`${TEST_ID}-title`)).toHaveTextContent(/\[اسم المجموعة\]/);
    expect(screen.getByTestId(`${TEST_ID}-subtitle`)).toHaveTextContent(/\[اسم الكتاب\]/);
  });

  it('holds back, then the text size, save and share, in that order', async () => {
    await renderHeader();
    const order = testIdsInOrder(screen.toJSON(), TEST_ID);
    expect(order.indexOf(`${TEST_ID}-back`)).toBeLessThan(order.indexOf(`${TEST_ID}-text-size`));
    expect(order.indexOf(`${TEST_ID}-text-size`)).toBeLessThan(order.indexOf(`${TEST_ID}-toolbar-save`));
    expect(order.indexOf(`${TEST_ID}-toolbar-save`)).toBeLessThan(order.indexOf(`${TEST_ID}-toolbar-share`));
  });

  it('draws the toolbar with no container behind its buttons', async () => {
    await renderHeader();
    const style = flatStyle(screen.getByTestId(`${TEST_ID}-toolbar`).props.style);
    expect(style.backgroundColor).toBeUndefined();
    expect(style.borderWidth).toBeUndefined();
    expect(screen.queryByTestId(`${TEST_ID}-toolbar-glass`)).toBeNull();
  });

  it('calls onBack, onTextSize, onToggleSave and onShare', async () => {
    const callbacks = await renderHeader();
    await press(screen.getByRole('button', { name: 'رجوع' }));
    await press(screen.getByRole('button', { name: 'حجم النص' }));
    await press(screen.getByRole('button', { name: 'حفظ الحديث' }));
    await press(screen.getByRole('button', { name: 'مشاركة' }));
    expect(callbacks.onBack).toHaveBeenCalledTimes(1);
    expect(callbacks.onTextSize).toHaveBeenCalledTimes(1);
    expect(callbacks.onToggleSave).toHaveBeenCalledTimes(1);
    expect(callbacks.onShare).toHaveBeenCalledTimes(1);
  });

  it('reports the text size button as expanded while the control is open', async () => {
    await renderHeader({ textSizeOpen: true });
    expect(screen.getByRole('button', { name: 'حجم النص', expanded: true })).toBeOnTheScreen();
  });

  it('shows the saved state on the bookmark button', async () => {
    await renderHeader({ saved: true });
    expect(screen.getByRole('button', { name: 'إزالة من المحفوظات' })).toBeOnTheScreen();
  });

  it('has no raw colour literal and no physical side keys', () => {
    expect(rawColorLiteralsInFeature('src/features/hadith/components/HadithReaderHeader.tsx')).toEqual([]);
    expect(physicalSides({})).toEqual([]);
  });

  it('hides share for a placeholder and keeps save and the text size', async () => {
    await renderHeader({ locale: 'en', shareable: false });
    expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
    expect(screen.getByTestId(`${TEST_ID}-toolbar-save`)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Text size' })).toBeOnTheScreen();
  });
});
