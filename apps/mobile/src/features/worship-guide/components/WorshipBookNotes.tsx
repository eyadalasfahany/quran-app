import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { arabicTextDirection, ORNATE_CLOSE, ORNATE_OPEN, QuranText, UiText } from '@/shared/ui';

import type { BookRun } from '../data/bookModel';
import { bookVerseKey } from '../data/bookVerses';
import { PrayerGuideSectionLabel } from '@/features/prayer-guide/components/PrayerGuideSectionLabel';

import { trimRunSpaces } from './bookRunText';

/**
 * The footnotes of one chapter (ADR 0158): a gold label «الحواشي», then each note in muted caption at line height 22,
 * with its number in brackets in the source's own Western digits. Nothing is drawn when the chapter has no notes. `first`
 * is the number of the chapter's first note; a quoted verse inside a note is drawn in the Quran font.
 */
export function WorshipBookNotes({
  notes,
  first,
  verses,
  testID = 'worship-book-notes',
}: {
  notes: readonly (readonly BookRun[])[];
  first: number;
  verses: ReadonlyMap<string, string>;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (notes.length === 0) {
    return null;
  }

  return (
    <View style={{ gap: theme.space[2] }} testID={testID}>
      <PrayerGuideSectionLabel label={t('worshipGuide.books.notes')} testID={`${testID}-label`} />
      {notes.map((note, index) => {
        const number = `(${first + index}) `;
        return (
          <View key={index} style={{ gap: theme.space[1] }} testID={`${testID}-note`}>
            {typeof note[0] === 'string' ? null : (
              <UiText selectable style={[arabicTextDirection, { lineHeight: 22 }]} tone="muted" variant="caption">
                {number.trimEnd()}
              </UiText>
            )}
            {note.map((run, runIndex) => {
              if (typeof run === 'string') {
                const text = trimRunSpaces(run);
                const prefixed = runIndex === 0 ? `${number}${text}` : text;
                if (prefixed.length === 0) {
                  return null;
                }
                return (
                  <UiText
                    key={runIndex}
                    selectable
                    style={[arabicTextDirection, { lineHeight: 22 }]}
                    tone="muted"
                    variant="caption"
                  >
                    {prefixed}
                  </UiText>
                );
              }
              const verse = verses.get(bookVerseKey(run.q));
              if (verse === undefined) {
                return null;
              }
              return (
                <QuranText key={runIndex} align="center" selectable variant="quranPanel">
                  {`${ORNATE_OPEN}${verse}${ORNATE_CLOSE}`}
                </QuranText>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}
