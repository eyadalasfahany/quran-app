import { screen } from '@testing-library/react-native';

import type { AzkarSegment } from '@/features/azkar/data/model';
import { quranSegmentKey } from '@/features/azkar/data/quran-segments';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { renderUi } from '../../../../jest/render-ui';
import { DuaSourcedBody } from './DuaSourcedBody';

const TEXT = 'نص تجريبي ١ — ليس دعاءً';
const QURAN_TEXT = 'FIXTURE verse 1 — not a dua';

const textSegment: AzkarSegment = {
  resourceId: 1,
  itemId: 1,
  position: 1,
  kind: 'text',
  textAr: TEXT,
  quranSurah: null,
  quranVerseFrom: null,
  quranVerseTo: null,
  wordFrom: null,
  wordTo: null,
  textSearch: null,
};

const quranSegment: AzkarSegment = {
  ...textSegment,
  position: 2,
  kind: 'quran',
  textAr: null,
  quranSurah: 1,
  quranVerseFrom: 1,
  quranVerseTo: 1,
};

const verses = new Map([[quranSegmentKey(quranSegment), [QURAN_TEXT]]]);

describe('DuaSourcedBody', () => {
  it('renders textAr as one block when there are no segments', async () => {
    await renderUi(<DuaSourcedBody quranVerses={new Map()} segments={[]} textAr={TEXT} />);
    expect(screen.getByTestId('dua-sourced-body')).toBeOnTheScreen();
    expect(screen.getByText(TEXT)).toBeOnTheScreen();
  });

  it('renders the text and Quran blocks from segments', async () => {
    await renderUi(<DuaSourcedBody quranVerses={verses} segments={[textSegment, quranSegment]} textAr={TEXT} />);
    expect(screen.getByText(TEXT)).toBeOnTheScreen();
    expect(screen.getByText(new RegExp(QURAN_TEXT))).toBeOnTheScreen();
  });

  it('renders nothing when textAr is blank and there are no segments', async () => {
    await renderUi(<DuaSourcedBody quranVerses={new Map()} segments={[]} textAr="   " />);
    expect(screen.queryByTestId('dua-sourced-body')).toBeNull();
  });

  it('renders nothing when the only Quran block resolves to no verses', async () => {
    await renderUi(<DuaSourcedBody quranVerses={new Map()} segments={[quranSegment]} textAr={TEXT} />);
    expect(screen.queryByTestId('dua-sourced-body')).toBeNull();
    expect(screen.queryByText(TEXT)).toBeNull();
  });

  it('renders in English layout', async () => {
    await renderUi(<DuaSourcedBody quranVerses={new Map()} segments={[]} textAr={TEXT} />, { locale: 'en' });
    expect(screen.getByText(TEXT)).toBeOnTheScreen();
  });

  it('uses fixture and i18n only in source', () => {
    expect(featureComponentLiterals('features/duas/components/DuaSourcedBody.tsx')).toEqual([]);
  });
});
