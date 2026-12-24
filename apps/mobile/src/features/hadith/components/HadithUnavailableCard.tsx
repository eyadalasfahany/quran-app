import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { ArchNumberBadge, UiText } from '@/shared/ui';

import { formatHadithNumber } from '../format';

const GAP = 12;
const PADDING = 16;
const MAX_BADGE_CHARACTERS = 6;

/**
 * A placeholder card in a list: no source has this hadith yet. A slim card with the arch number badge and the note in the
 * UI font, muted. It stays tappable: it opens the reader, which shows the same note (ADR 0076).
 */
export function HadithUnavailableCard({
  hadithNumber,
  onPress,
  testID = 'hadith-unavailable-card',
}: {
  /** The display number, for example `'5709'` or `'5709–5712'`; formatted for the locale by the card. */
  hadithNumber: string;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const number = formatHadithNumber(hadithNumber, locale);
  const note = t('hadith.unavailable.title', { n: number });

  return (
    <Pressable
      accessibilityLabel={note}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: theme.colors.cardStroke,
        borderRadius: theme.radius.hero,
        borderWidth: theme.stroke.hairline,
        flexDirection: 'row',
        gap: GAP,
        opacity: pressed ? theme.opacity.pressed : 1,
        padding: PADDING,
      })}
      testID={testID}
    >
      {/* A merged range («5709–5712») does not fit the arch: the note beside it says the numbers. */}
      <ArchNumberBadge label={number.length > MAX_BADGE_CHARACTERS ? undefined : number} testID={`${testID}-badge`} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <UiText tone="muted" testID={`${testID}-note`} variant="label" weight={400}>
          {note}
        </UiText>
      </View>
    </Pressable>
  );
}
