import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { BadgeHadithCard } from './BadgeHadithCard';

const TEXT = 'FIXTURE hadith text 1 — not a hadith';

describe('BadgeHadithCard', () => {
  it('shows the text byte for byte with its reference, and opens the reader when pressed', async () => {
    const onOpen = jest.fn();
    const screen = await renderUi(<BadgeHadithCard label="من السنة" onOpen={onOpen} openLabel="افتح الحديث" reference="صحيح مسلم · ١٨٣٠" text={TEXT} />);
    expect(screen.getByText(TEXT)).toBeTruthy();
    expect(screen.getByText('صحيح مسلم · ١٨٣٠')).toBeTruthy();
    fireEvent.press(screen.getByRole('link', { name: 'صحيح مسلم · ١٨٣٠' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('shows only the book and the number, with no link, when the collection is not installed', async () => {
    const screen = await renderUi(<BadgeHadithCard label="من السنة" onOpen={jest.fn()} openLabel="افتح الحديث" reference="صحيح مسلم · ١٨٣٠" text={null} />);
    expect(screen.getByText('صحيح مسلم · ١٨٣٠')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('keeps the hadith text as it is in English', async () => {
    const screen = await renderUi(<BadgeHadithCard label="From the Sunnah" onOpen={jest.fn()} openLabel="Open" reference="Sahih Muslim · 1830" text={TEXT} />, { locale: 'en' });
    expect(screen.getByText(TEXT)).toBeTruthy();
  });
});
