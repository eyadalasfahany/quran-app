import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Chip } from '@/shared/ui/Chip';
import { UiText } from '@/shared/ui';

export type BookmarkKind = 'quran' | 'hadith';

const KINDS: readonly BookmarkKind[] = ['quran', 'hadith'];

/**
 * The bookmarks section's kind chips, as the «مصحفي» bookmarks frame draws them: 13 pt pills. The selected kind has a brand
 * border and brand text (600); the other is muted with a card stroke. Radio options, like HighlightFilterChips.
 */
export function BookmarkKindTabs({
  value,
  onChange,
  count,
  testID = 'my-quran-bookmark-kinds',
}: {
  value: BookmarkKind;
  onChange: (kind: BookmarkKind) => void;
  /** The number of Quran bookmarks, drawn at the row's end («٥ علامات»). Omit it to hide the count. */
  count?: number;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();

  return (
    <View
      accessibilityLabel={t('myQuran.bookmarkKindsLabel')}
      style={{ alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: theme.space[2] }}
      testID={testID}
    >
      {KINDS.map((kind) => (
        <Chip
          key={kind}
          label={t(`myQuran.bookmarkKinds.${kind}`)}
          onPress={() => onChange(kind)}
          role="radio"
          selected={kind === value}
          selectedStyle="edge"
          size="sm"
          testID={`${testID}-${kind}`}
          variant="outlined"
        />
      ))}
      {count === undefined ? null : (
        <UiText
          style={{ fontSize: 13, lineHeight: 18, marginStart: 'auto' }}
          testID={`${testID}-count`}
          tone="muted"
          variant="caption"
        >
          {t('myQuran.bookmarkCount', { count, formatted: formatNumber(count, locale) })}
        </UiText>
      )}
    </View>
  );
}
