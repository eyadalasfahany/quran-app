// Frames FiqhError and FiqhLimit (screens/frames/fiqh).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, useContrastColors, V2IconTile } from '@/shared/ui';

import type { FiqhErrorKind } from '../hooks/useFiqhQuestion';

import { FiqhAskButton } from './FiqhAskButton';

const WIFI_OFF = { ios: 'wifi.slash', android: 'wifi_off' } as const;
const ALERT = { ios: 'exclamationmark.circle', android: 'error' } as const;
// The frames' card: 18 px across (no space token), the 52 pt icon tile (ADR 0116), and a 17/24 message.
const CARD_PADDING_X = 18;
const BODY_LINE_HEIGHT = 24;

/**
 * What went wrong and what to do. The question stays in the field or the echo, so a retry sends it again.
 * A run that failed on the server is the same copy as a lost connection to the service, on purpose.
 * Device and spend caps have no retry because a retry cannot help before the next day.
 */
export function FiqhErrorState({ kind, onRetry, testID = 'fiqh-error' }: { kind: FiqhErrorKind; onRetry: () => void; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const offline = kind === 'offline';
  const body = bodyKey(kind);
  const hasRetry = kind !== 'invalid' && kind !== 'deviceLimit' && kind !== 'spendCap';

  return (
    <View
      accessibilityLabel={offline ? t('fiqh.errors.offlineTitle') : t(body)}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={{
        alignItems: 'center',
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.cardStroke,
        borderRadius: theme.radius.hero,
        borderWidth: theme.stroke.hairline,
        gap: theme.space[3],
        paddingHorizontal: CARD_PADDING_X,
        paddingVertical: theme.space[5],
      }}
      testID={testID}
    >
      <View style={{ alignItems: 'center', gap: theme.space[3] }}>
        <V2IconTile icon={offline ? WIFI_OFF : ALERT} size={52} testID={`${testID}-icon`} />
        {offline ? (
          <UiText style={{ textAlign: 'center' }} variant="headline" weight={600}>
            {t('fiqh.errors.offlineTitle')}
          </UiText>
        ) : null}
        {offline ? (
          <UiText style={{ textAlign: 'center' }} tone="muted" variant="subhead">
            {t(body)}
          </UiText>
        ) : (
          <UiText style={{ lineHeight: BODY_LINE_HEIGHT, textAlign: 'center' }} variant="body">
            {t(body)}
          </UiText>
        )}
      </View>
      {hasRetry ? <FiqhAskButton kind="retry" onPress={onRetry} testID={`${testID}-retry`} /> : null}
    </View>
  );
}

function bodyKey(
  kind: FiqhErrorKind,
):
  | 'fiqh.errors.offline'
  | 'fiqh.errors.busy'
  | 'fiqh.errors.deviceLimit'
  | 'fiqh.errors.spendCap'
  | 'fiqh.errors.invalid'
  | 'fiqh.errors.unavailable'
  | 'fiqh.errors.failed' {
  switch (kind) {
    case 'offline':
      return 'fiqh.errors.offline';
    case 'busy':
      return 'fiqh.errors.busy';
    case 'deviceLimit':
      return 'fiqh.errors.deviceLimit';
    case 'spendCap':
      return 'fiqh.errors.spendCap';
    case 'invalid':
      return 'fiqh.errors.invalid';
    case 'unavailable':
    case 'disabled':
      return 'fiqh.errors.unavailable';
    case 'failed':
    case 'timeout':
      return 'fiqh.errors.failed';
  }
}
