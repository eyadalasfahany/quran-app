import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useWidthClass } from '@/core/layout/useWindowClass';
import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

/** Five on a phone, ten on a wider window, so the cells keep about the same size on an iPad. */
const COLUMNS = 5;
const WIDE_COLUMNS = 10;
const CELL_HEIGHT = 56;

/** The ayah numbers of one surah, five or ten in a row, drawn as small v2 cards (frame «IndexV2JumpAyah»). A tap picks the ayah. */
export function AyahNumberGrid({ count, onPick, testID = 'ayah-grid' }: { count: number; onPick: (ayah: number) => void; testID?: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const colors = useContrastColors();
  const columns = useWidthClass() === 'compact' ? COLUMNS : WIDE_COLUMNS;

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -theme.space[1] }} testID={testID}>
      {Array.from({ length: count }, (_, index) => index + 1).map((ayah) => {
        const number = formatNumber(ayah, locale);
        return (
          <View key={ayah} style={{ padding: theme.space[1], width: `${100 / columns}%` }}>
            <Pressable
              accessibilityLabel={t('ui.ayahNumber', { number })}
              accessibilityRole="button"
              onPress={() => onPick(ayah)}
              style={({ pressed }) => ({
                alignItems: 'center',
                backgroundColor: pressed ? colors.fillSecondary : theme.colors.surfaceRaised,
                borderColor: colors.cardStroke,
                borderRadius: 18,
                borderWidth: theme.stroke.hairline,
                justifyContent: 'center',
                minHeight: CELL_HEIGHT,
              })}
              testID={`${testID}-${ayah}`}
            >
              <UiText adjustsFontSizeToFit numberOfLines={1} variant="headline" weight={600}>
                {number}
              </UiText>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}
