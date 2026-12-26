import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { IconButton, UiText } from '@/shared/ui';
import { BACK_ICON } from '@/shared/ui/BackButton';

const CLOSE = { ios: 'xmark', android: 'close' } as const;

/**
 * The guide's header: a leading button (close, or back for a pushed screen), the centred title and a line under it.
 * The line is «٥ من ١٦» from `current` and `total`, or `progressLabel` when the screen counts something else (a book's
 * page). `showProgress={false}` draws no line.
 */
export function PrayerGuideTopBar({
  current,
  total,
  onClose,
  leading = 'close',
  progressLabel,
  showProgress = true,
  testID = 'prayer-guide-top-bar',
  title,
}: {
  current?: number;
  total?: number;
  /** Called by the leading button: close, or back when `leading` is `back`. */
  onClose: () => void;
  /** Close (default) for a guide; back for a screen pushed from one, which draws the shared back chevron. */
  leading?: 'close' | 'back';
  /** Replaces the «٥ من ١٦» line. */
  progressLabel?: string;
  showProgress?: boolean;
  testID?: string;
  /** The centred title; defaults to the How-to-pray title (the worship guide passes its own). */
  title?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const line =
    progressLabel ??
    (current !== undefined && total !== undefined
      ? t('prayerGuide.stepOf', { current: formatNumber(current, locale), total: formatNumber(total, locale) })
      : undefined);

  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', paddingHorizontal: theme.space[4] }} testID={testID}>
      {leading === 'back' ? (
        <IconButton
          icon={BACK_ICON}
          label={t('common.back')}
          mirrorInRtl
          onPress={onClose}
          testID={`${testID}-back`}
          variant="plain"
        />
      ) : (
        <IconButton icon={CLOSE} label={t('prayerGuide.close')} onPress={onClose} testID={`${testID}-close`} variant="plain" />
      )}
      <View style={{ alignItems: 'center', flex: 1 }}>
        {/* Full width: alone (no progress line), Android measured the title too narrow and cut «الصلاة». */}
        <UiText accessibilityRole="header" align="center" style={{ alignSelf: 'stretch' }} variant="subhead" weight={600}>
          {title ?? t('prayerGuide.title')}
        </UiText>
        {showProgress && line !== undefined ? (
          <UiText align="center" testID={`${testID}-progress`} tone="muted" variant="label" weight={400}>
            {line}
          </UiText>
        ) : null}
      </View>
      <View style={{ minWidth: theme.size.touchTarget }} />
    </View>
  );
}
