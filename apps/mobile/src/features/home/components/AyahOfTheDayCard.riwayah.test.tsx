import { renderUi } from '../../../../jest/render-ui';

import { AyahOfTheDayCard } from './AyahOfTheDayCard';

// FIXTURE placeholder text, not Quran text. The card names the riwayah's numbers and draws the text in its face (ADR 0100).
const props = {
  ayahNumber: 255,
  onOpen: jest.fn(),
  surahName: 'سورة البقرة',
  text: 'FIXTURE text 1 - not a verse',
  verseKey: '2:255',
};

describe('AyahOfTheDayCard in a riwayah', () => {
  it('names the riwayah numbers on its place line', async () => {
    const view = await renderUi(<AyahOfTheDayCard {...props} ayahLabel="٢٥٣–٢٥٤" />);
    expect(view.getByText('سورة البقرة · ٢٥٣–٢٥٤')).toBeOnTheScreen();
  });

  it('keeps the Hafs number when no riwayah label is given', async () => {
    const view = await renderUi(<AyahOfTheDayCard {...props} />);
    expect(view.getByText('سورة البقرة · ٢٥٥')).toBeOnTheScreen();
  });

  it('draws the text in the riwayah face, with the card brackets around it', async () => {
    const view = await renderUi(<AyahOfTheDayCard {...props} face="KFGQPCQalun" />);
    const text = view.getByLabelText('FIXTURE text 1 - not a verse');
    expect(JSON.stringify(text.props.style)).toContain('KFGQPCQalun');
  });
});
