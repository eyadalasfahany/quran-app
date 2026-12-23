import { renderUi } from '../../../../jest/render-ui';

import { ContinueReadingCard } from './ContinueReadingCard';

// FIXTURE placeholder text, not Quran text. The riwayah's place line names its own numbers (ADR 0100).
const props = {
  ayah: 255,
  juz: 3,
  onPress: jest.fn(),
  page: 42,
  surahName: 'سورة البقرة',
};

describe('ContinueReadingCard in a riwayah', () => {
  it('names the riwayah numbers on the place line, in place of the Hafs ayah', async () => {
    const view = await renderUi(<ContinueReadingCard {...props} ayahLabel="٢٥٣–٢٥٤" />);
    expect(view.getByText('الآية ٢٥٣–٢٥٤ · صفحة ٤٢ · الجزء ٣')).toBeOnTheScreen();
  });

  it('keeps the Hafs place line when no riwayah label is given', async () => {
    const view = await renderUi(<ContinueReadingCard {...props} />);
    expect(view.getByText('الآية ٢٥٥ · صفحة ٤٢ · الجزء ٣')).toBeOnTheScreen();
  });

  it('draws the page text in the riwayah face, as stored', async () => {
    const view = await renderUi(<ContinueReadingCard {...props} face="KFGQPCWarsh" text="FIXTURE text 1 - not a verse" />);
    const page = view.getByText('FIXTURE text 1 - not a verse', { includeHiddenElements: true });
    expect(JSON.stringify(page.props.style)).toContain('KFGQPCWarsh');
  });

  it('en: the place line uses the riwayah label too', async () => {
    const view = await renderUi(<ContinueReadingCard {...props} ayahLabel="253–254" />, { locale: 'en' });
    expect(view.getByText('Ayah 253–254 · Page 42 · Juz 3', { exact: false })).toBeOnTheScreen();
  });
});
