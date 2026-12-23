import { fireEvent, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { locales, renderUi } from '../../../../../jest/render-ui';

import { ShareChoiceSheet } from './ShareChoiceSheet';

// The sheet slides in, so until its animation ends it is hidden to the query, as on a device.
const SHOWN = { includeHiddenElements: true } as const;

const copy = {
  ar: {
    title: 'مشاركة الآية',
    subtitle: 'الفاتحة · الآية ٢',
    text: 'مشاركة كنص',
    textHint: 'نص الآية مع اسم السورة ورقمها',
    image: 'مشاركة كصورة',
    imageHint: 'اختر الآيات والخلفية، ثم شارك الصورة',
    close: 'إغلاق',
  },
  en: {
    title: 'Share ayah',
    subtitle: 'Al-Fatiha · Ayah 2',
    text: 'Share as text',
    textHint: "The ayah's text with the surah name and number",
    image: 'Share as image',
    imageHint: 'Pick the ayat and background, then share the image',
    close: 'Close',
  },
} as const;

// The sheet reads the bottom inset, so it is drawn inside a safe-area provider, as the app is.
const SAFE_AREA = { frame: { height: 844, width: 390, x: 0, y: 0 }, insets: { bottom: 34, left: 0, right: 0, top: 47 } };

function sheet(props: Partial<React.ComponentProps<typeof ShareChoiceSheet>> = {}, locale: 'ar' | 'en' = 'en') {
  return (
    <SafeAreaProvider initialMetrics={SAFE_AREA}>
    <ShareChoiceSheet
      onCancel={() => undefined}
      onShareImage={() => undefined}
      onShareText={() => undefined}
      subtitle={copy[locale].subtitle}
      visible
      {...props}
    />
    </SafeAreaProvider>
  );
}

describe('ShareChoiceSheet', () => {
  it('shows the title, the subtitle, a close button and the two options', async () => {
    const view = await renderUi(sheet(), { locale: 'en' });

    expect(view.getByRole('header', { name: 'Share ayah', ...SHOWN })).toBeOnTheScreen();
    expect(view.getByText('Al-Fatiha · Ayah 2', SHOWN)).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Close', ...SHOWN })).toBeOnTheScreen();
    expect(view.getByTestId('share-choice-text', SHOWN)).toBeOnTheScreen();
    expect(view.getByTestId('share-choice-image', SHOWN)).toBeOnTheScreen();
  });

  it('gives each option its hint, spoken after its title', async () => {
    const view = await renderUi(sheet(), { locale: 'en' });

    expect(view.getByText("The ayah's text with the surah name and number", SHOWN)).toBeOnTheScreen();
    expect(view.getByText('Pick the ayat and background, then share the image', SHOWN)).toBeOnTheScreen();
    expect(view.getByTestId('share-choice-text', SHOWN).props.accessibilityLabel).toBe(
      "Share as text, The ayah's text with the surah name and number",
    );
  });

  it('shares as text when the text option is pressed', async () => {
    const onShareText = jest.fn();
    const onShareImage = jest.fn();
    const view = await renderUi(sheet({ onShareImage, onShareText }), { locale: 'en' });

    await fireEvent.press(view.getByTestId('share-choice-text', SHOWN));

    expect(onShareText).toHaveBeenCalledTimes(1);
    expect(onShareImage).not.toHaveBeenCalled();
  });

  it('shows the tafsir row only when a tafsir share is offered', async () => {
    const hidden = await renderUi(sheet(), { locale: 'en' });
    expect(hidden.queryByTestId('share-choice-tafsir', SHOWN)).toBeNull();

    const onShareTafsir = jest.fn();
    const view = await renderUi(
      sheet({ onShareTafsir, tafsirHint: 'Al-Muyassar', tafsirTitle: 'Share with tafsir' }),
      { locale: 'en' },
    );

    expect(view.getByText('Share with tafsir', SHOWN)).toBeOnTheScreen();
    expect(view.getByText('Al-Muyassar', SHOWN)).toBeOnTheScreen();
    await fireEvent.press(view.getByTestId('share-choice-tafsir', SHOWN));
    expect(onShareTafsir).toHaveBeenCalledTimes(1);
  });

  it('shares as an image when the image option is pressed', async () => {
    const onShareText = jest.fn();
    const onShareImage = jest.fn();
    const view = await renderUi(sheet({ onShareImage, onShareText }), { locale: 'en' });

    await fireEvent.press(view.getByTestId('share-choice-image', SHOWN));

    // The next screen opens once the sheet has left.
    await waitFor(() => expect(onShareImage).toHaveBeenCalledTimes(1));
    expect(onShareText).not.toHaveBeenCalled();
  });

  it('cancels from the close button', async () => {
    const onCancel = jest.fn();
    const view = await renderUi(sheet({ onCancel }), { locale: 'en' });

    await fireEvent.press(view.getByTestId('share-choice-header-close', SHOWN));

    await waitFor(() => expect(onCancel).toHaveBeenCalledTimes(1));
  });

  it('cancels from the scrim', async () => {
    const onCancel = jest.fn();
    const view = await renderUi(sheet({ onCancel }), { locale: 'en' });

    await fireEvent.press(view.getByTestId('sheet-backdrop', SHOWN));

    await waitFor(() => expect(onCancel).toHaveBeenCalledTimes(1));
  });

  it('is not shown when not visible', async () => {
    const view = await renderUi(sheet({ visible: false }), { locale: 'en' });

    expect(view.queryByTestId('share-choice-text', SHOWN)).toBeNull();
  });

  it.each(locales)('names the title and the options in %s', async (locale) => {
    const view = await renderUi(sheet({}, locale), { locale });

    expect(view.getByText(copy[locale].title, SHOWN)).toBeOnTheScreen();
    expect(view.getByText(copy[locale].text, SHOWN)).toBeOnTheScreen();
    expect(view.getByText(copy[locale].image, SHOWN)).toBeOnTheScreen();
    expect(view.getByText(copy[locale].textHint, SHOWN)).toBeOnTheScreen();
    expect(view.getByText(copy[locale].imageHint, SHOWN)).toBeOnTheScreen();
    expect(view.getByRole('button', { name: copy[locale].close, ...SHOWN })).toBeOnTheScreen();
  });
});
