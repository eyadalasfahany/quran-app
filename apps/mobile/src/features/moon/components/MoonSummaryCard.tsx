import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import { MoonPhaseDisc } from './MoonPhaseDisc';

/**
 * The hero card (#MoonSighting; v2 hero): the evening's date line, the age at sunset, and the illumination, on the brand
 * gradient. The labels are heroInk at 70%, the age in heroInk, the illumination value in heroAccent.
 */
export function MoonSummaryCard({
  eveningLabel,
  illumination,
  illuminationLabel,
  ageLabel,
  waxing,
  testID = 'moon-summary-card',
}: {
  eveningLabel: string;
  illumination: number;
  illuminationLabel: string;
  ageLabel: string;
  waxing: boolean;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;

  return (
    <View
      style={{
        alignItems: 'center',
        backgroundImage: `linear-gradient(143deg, ${colors.iconTileStart} 0%, ${colors.iconTileEnd} 71%)`,
        borderRadius: theme.radius.hero,
        flexDirection: 'row',
        gap: theme.space[4],
        padding: theme.space[4],
      }}
      testID={testID}
    >
      <MoonPhaseDisc illumination={illumination} waxing={waxing} />
      <View style={{ flex: 1, gap: theme.space[1] }}>
        <UiText style={{ color: colors.heroInk, opacity: 0.7 }} variant="caption">
          {eveningLabel}
        </UiText>
        <UiText style={{ color: colors.heroInk, opacity: 0.7 }} testID={`${testID}-age-label`} variant="caption">
          {t('moon.summary.age')}
        </UiText>
        <UiText style={{ color: colors.heroInk }} testID={`${testID}-age`} variant="displaySm">
          {ageLabel}
        </UiText>
        <UiText variant="subhead">
          <UiText style={{ color: colors.heroInk, opacity: 0.7 }} variant="subhead">
            {t('moon.summary.illumination')}
          </UiText>
          {' · '}
          <UiText style={{ color: colors.heroAccent }} testID={`${testID}-illumination`} variant="subhead" weight={600}>
            {illuminationLabel}
          </UiText>
        </UiText>
      </View>
    </View>
  );
}
