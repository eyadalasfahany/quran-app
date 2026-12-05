// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, UiText, useContrastColors } from '@/shared/ui';

import type { FiqhErrorKind } from '../hooks/useFiqhQuestion';

import { FiqhAskButton } from './FiqhAskButton';

const WIFI_OFF = { ios: 'wifi.slash', android: 'wifi_off' } as const;
const ALERT = { ios: 'exclamationmark.circle', android: 'error' } as const;

/**
 * What went wrong and what to do (frames FiqhError). The question stays in the field or the echo, so a retry sends it
 * again. A run that failed on the server is the same copy as a lost connection to the service, on purpose.
 */
export function FiqhErrorState({ kind, onRetry, testID = 'fiqh-error' }: { kind: FiqhErrorKind; onRetry: () => void; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const offline = kind === 'offline';
  const body = bodyKey(kind);

  return (
    <View
      accessibilityLabel={offline ? t('fiqh.errors.offlineTitle') : t(body)}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={{
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.line,
        borderRadius: theme.radius.xl,
        borderWidth: theme.stroke.hairline,
        gap: theme.space[3],
        padding: theme.space[4],
      }}
      testID={testID}
    >
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[2] }}>
        <Icon color={colors.inkMuted} name={offline ? WIFI_OFF : ALERT} size={20} />
        {offline ? (
          <UiText style={{ flex: 1 }} variant="headline" weight={600}>
            {t('fiqh.errors.offlineTitle')}
          </UiText>
        ) : null}
        <UiText style={{ flex: 1, lineHeight: 24 }} tone={offline ? 'muted' : 'ink'} variant="subhead">
          {t(body)}
        </UiText>
      </View>
      {kind === 'invalid' ? null : <FiqhAskButton kind="retry" onPress={onRetry} testID={`${testID}-retry`} />}
    </View>
  );
}

function bodyKey(kind: FiqhErrorKind): 'fiqh.errors.offline' | 'fiqh.errors.busy' | 'fiqh.errors.invalid' | 'fiqh.errors.unavailable' | 'fiqh.errors.failed' {
  switch (kind) {
    case 'offline':
      return 'fiqh.errors.offline';
    case 'busy':
      return 'fiqh.errors.busy';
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
