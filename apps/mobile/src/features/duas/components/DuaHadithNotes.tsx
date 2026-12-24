import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import { DuaNoteCard } from './DuaNoteCard';

/**
 * The meaning and the benefits of a prophetic dua (frame «DuaHadithDetailV2»): one note card each, in that order. An empty
 * field is left out, with its card. Renders nothing when both are empty.
 */
export function DuaHadithNotes({
  explanation,
  hints,
  testID = 'dua-hadith-notes',
}: {
  explanation: string | null;
  hints: string | null;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  const sections = [
    { key: 'explanation', title: t('duas.hadith.explanation'), body: explanation },
    { key: 'hints', title: t('duas.hadith.hints'), body: hints },
  ].flatMap((section) => (section.body === null || section.body.trim().length === 0 ? [] : [{ ...section, body: section.body }]));

  if (sections.length === 0) {
    return null;
  }

  return (
    <View style={{ gap: theme.space[3] }} testID={testID}>
      {sections.map((section) => (
        <DuaNoteCard body={section.body} key={section.key} testID={`dua-note-${section.key}`} title={section.title} />
      ))}
    </View>
  );
}
