import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { BackButton } from '@/shared/ui/BackButton';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { KeyboardAwareScrollView } from '@/shared/ui/KeyboardAwareScrollView';
import { ListRow } from '@/shared/ui/ListRow';
import { Screen } from '@/shared/ui/Screen';
import { ScreenHeader } from '@/shared/ui/ScreenHeader';
import { SearchField } from '@/shared/ui/SearchField';
import { UiText } from '@/shared/ui/UiText';

import { useSocketCheck } from '../data/hooks/useSocketCheck';

/**
 * Developer-only connection check (`/quiz/socket-check`, not linked from anywhere). It shows the socket state, the events
 * received and missing, the delay against the fastest event, ten round-trip pings and the last reconnect.
 */
export function SocketCheckScreen() {
  const { t } = useTranslation();
  const locale = useLocale();
  const router = useRouter();
  const theme = useTheme();
  const [appKey, setAppKey] = useState(process.env.EXPO_PUBLIC_REVERB_KEY ?? '');
  const check = useSocketCheck(appKey);

  const formatMs = (value: number | null) =>
    value === null ? t('quiz.socketCheck.none') : t('quiz.socketCheck.ms', { value: formatNumber(Math.round(value), locale) });
  const missing =
    check.stats.missing.length === 0
      ? t('quiz.socketCheck.missingNone')
      : check.stats.missing
          .slice(0, 20)
          .map((n) => formatNumber(n, locale))
          .join(', ');

  return (
    <Screen railInset={false} testID="socket-check-screen">
      <ScreenHeader leading={<BackButton onPress={() => router.back()} />} hint={t('quiz.socketCheck.hint')} title={t('quiz.socketCheck.title')} />
      <KeyboardAwareScrollView contentContainerStyle={{ gap: theme.space[4], paddingBottom: theme.space[6], paddingHorizontal: theme.space[5] }}>
        <SearchField
          onChangeText={setAppKey}
          onSubmit={() => undefined}
          placeholder={t('quiz.socketCheck.keyPlaceholder')}
          testID="socket-check-key"
          value={appKey}
        />
        {appKey.trim() === '' ? <UiText tone="muted">{t('quiz.socketCheck.noKey')}</UiText> : null}
        <Button
          disabled={!check.running && appKey.trim() === ''}
          label={check.running ? t('quiz.socketCheck.disconnect') : t('quiz.socketCheck.connect')}
          onPress={check.running ? check.disconnect : check.connect}
          variant="primary"
        />
        <Button disabled={!check.running || check.ping.measuring} label={t('quiz.socketCheck.measure')} onPress={check.measure} />
        <Card>
          <ListRow
            chevron={false}
            title={t('quiz.socketCheck.stateRow')}
            trailing={<UiText>{t(`quiz.socketCheck.state.${check.socketState}`)}</UiText>}
          />
          <ListRow
            chevron={false}
            title={t('quiz.socketCheck.received')}
            trailing={
              <UiText>
                {t('quiz.socketCheck.receivedValue', {
                  expected: formatNumber(check.stats.expected, locale),
                  received: formatNumber(check.stats.received, locale),
                })}
              </UiText>
            }
          />
          <ListRow chevron={false} title={t('quiz.socketCheck.missing')} trailing={<UiText>{missing}</UiText>} />
          <ListRow chevron={false} title={t('quiz.socketCheck.delayP50')} trailing={<UiText>{formatMs(check.stats.delayP50)}</UiText>} />
          <ListRow chevron={false} title={t('quiz.socketCheck.delayP95')} trailing={<UiText>{formatMs(check.stats.delayP95)}</UiText>} />
          <ListRow chevron={false} title={t('quiz.socketCheck.delayMax')} trailing={<UiText>{formatMs(check.stats.delayMax)}</UiText>} />
          <ListRow
            chevron={false}
            subtitle={
              check.ping.measuring || check.ping.answered.length > 0
                ? t('quiz.socketCheck.pingProgress', {
                    answered: formatNumber(check.ping.answered.length, locale),
                    total: formatNumber(check.ping.total, locale),
                  })
                : undefined
            }
            title={t('quiz.socketCheck.pingMedian')}
            trailing={<UiText>{formatMs(check.ping.medianMs)}</UiText>}
          />
          <ListRow chevron={false} title={t('quiz.socketCheck.reconnect')} trailing={<UiText>{formatMs(check.reconnectMs)}</UiText>} />
        </Card>
        <UiText tone="muted" variant="caption">
          {t('quiz.socketCheck.delayNote')}
        </UiText>
      </KeyboardAwareScrollView>
    </Screen>
  );
}
