
import { locales, renderUi } from '../../../../../jest/render-ui';

import { AyahShareNote } from './AyahShareNote';

describe('AyahShareNote', () => {
  it('renders nothing when there is no message', async () => {
    const view = await renderUi(<AyahShareNote message={null} />, { locale: 'en' });

    expect(view.queryByTestId('ayah-share-note')).toBeNull();
  });

  it.each(locales)('renders the message in %s', async (locale) => {
    const message = locale === 'ar' ? 'لا يتّسع النص لصورة واحدة' : 'The text won’t fit one image';
    const view = await renderUi(<AyahShareNote message={message} />, { locale });

    expect(view.getByText(message)).toBeOnTheScreen();
  });

  it('is a polite live text region', async () => {
    const view = await renderUi(<AyahShareNote message="Up to 10 ayat in one image" />, { locale: 'en' });

    const note = view.getByRole('text', { name: 'Up to 10 ayat in one image' });
    expect(note.props.accessibilityLiveRegion).toBe('polite');
  });

  it('uses the given test id', async () => {
    const view = await renderUi(<AyahShareNote message="x" testID="note-x" />, { locale: 'en' });

    expect(view.getByTestId('note-x')).toBeOnTheScreen();
  });
});
