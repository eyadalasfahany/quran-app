import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CONTENT_COLUMN_MAX_WIDTH } from '@/core/layout/ContentColumn';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { goBackOr } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import { BackButton, Screen, ScreenHeader } from '@/shared/ui';

import { muhasabaHref } from '../routes';

/** The frame of the three muhasaba pages: the header with the way back, and one centred, scrolling column. */
export function MuhasabaPage({ title, subtitle, trailing, children, testID }: { title: string; subtitle?: string; trailing?: ReactNode; children: ReactNode; testID: string }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const back = () => (router.canGoBack() ? router.back() : goBackOr(testID === 'muhasaba-screen' ? '/' : muhasabaHref.today));

  return (
    <Screen railInset={false} testID={testID} topInset={false}>
      <ScrollView
        {...HIDDEN_SCROLL_INDICATORS}
        contentContainerStyle={{
          alignSelf: 'center',
          gap: theme.space[3],
          maxWidth: CONTENT_COLUMN_MAX_WIDTH,
          paddingBottom: insets.bottom + theme.space[6],
          paddingHorizontal: theme.space[5],
          paddingTop: insets.top + theme.space[4],
          width: '100%',
        }}
        testID={`${testID}-scroll`}
      >
        <ScreenHeader leading={<BackButton onPress={back} />} subtitle={subtitle} title={title} trailing={trailing} />
        {children}
      </ScrollView>
    </Screen>
  );
}
