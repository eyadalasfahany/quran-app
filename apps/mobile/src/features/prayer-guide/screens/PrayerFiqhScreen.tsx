import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ContentColumn } from '@/core/layout';
import { goBackOr, MENU_TAB } from '@/core/navigation/go-back';
import { useScreenInsets } from '@/core/layout/useScreenInsets';
import { useTheme } from '@/core/theme';
import { IconButton, Screen, UiText } from '@/shared/ui';

import { PrayerFiqhPanel } from './PrayerFiqhPanel';

const CLOSE = { ios: 'xmark', android: 'close' } as const;

export function PrayerFiqhScreen({ testID = 'screen-prayer-fiqh' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useScreenInsets();

  return (
    <Screen testID={testID}>
      <ContentColumn gutter={0}>
        <View style={{ flex: 1, paddingBottom: Math.max(theme.space[4], insets.bottom), paddingTop: theme.space[2] }}>
          <View
            style={{
              alignItems: 'center',
              flexDirection: 'row',
              paddingHorizontal: theme.space[4],
            }}
          >
            <IconButton
              icon={CLOSE}
              label={t('prayerGuide.close')}
              onPress={() => goBackOr(MENU_TAB)}
              testID={`${testID}-close`}
              variant="plain"
            />
            <View style={{ alignItems: 'center', flex: 1 }}>
              <UiText accessibilityRole="header" align="center" variant="subhead" weight={600}>
                {t('prayerGuide.fiqh.screenTitle')}
              </UiText>
            </View>
            <View style={{ minWidth: theme.size.touchTarget }} />
          </View>
          <PrayerFiqhPanel testID={`${testID}-panel`} />
        </View>
      </ContentColumn>
    </Screen>
  );
}