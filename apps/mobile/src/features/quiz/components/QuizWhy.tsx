import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { arabicTextDirection } from '@/shared/ui/textStyles';
import { UiText } from '@/shared/ui/UiText';
import { V2Card } from '@/shared/ui/V2Card';
import { V2GroupTitle } from '@/shared/ui/V2GroupTitle';
import { V2ListGroup } from '@/shared/ui/V2ListGroup';
import { V2ListRow } from '@/shared/ui/V2ListRow';

const BOOK = { ios: 'book.fill', android: 'menu_book' } as const;

/**
 * «لماذا هذه الإجابة؟»: the explanation card and the ayah row. Each part shows only when its source exists, and with neither
 * the section renders nothing at all (docs/plans/quiz.md §3.0). The explanation is the stored text, never edited.
 */
export function QuizWhy({
  explanation,
  explanationSource,
  verseKey,
  onOpenVerse,
  testID,
}: {
  explanation: string | null;
  explanationSource?: string | null;
  verseKey: string | null;
  /** Opens the tafsir of the verse (`/tafsir/<verseKey>`). */
  onOpenVerse: (verseKey: string) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (!explanation && !verseKey) {
    return null;
  }

  return (
    <View style={{ gap: theme.space[3] }} testID={testID}>
      <V2GroupTitle testID={testID ? `${testID}-title` : undefined} title={t('quiz.why.title')} tone="gold" />
      {explanation ? (
        <V2Card testID={testID ? `${testID}-explanation` : undefined}>
          <UiText style={{ ...arabicTextDirection }} variant="body">
            {explanation}
          </UiText>
          {explanationSource ? (
            <UiText style={{ marginTop: 8 }} tone="muted" variant="caption">
              {explanationSource}
            </UiText>
          ) : null}
        </V2Card>
      ) : null}
      {verseKey ? (
        <V2ListGroup testID={testID ? `${testID}-verse-group` : undefined}>
          <V2ListRow
            icon={BOOK}
            onPress={() => onOpenVerse(verseKey)}
            subtitle={t('quiz.why.verseHint')}
            testID={testID ? `${testID}-verse` : undefined}
            title={t('quiz.why.verse')}
            tone="green"
          />
        </V2ListGroup>
      ) : null}
    </View>
  );
}
