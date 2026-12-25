import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { CONTENT_COLUMN_MAX_WIDTH } from '@/core/layout';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { useSideClear } from '@/core/layout/useSideClear';
import { useScaleIn, useTheme } from '@/core/theme';
import { ArchPanel, Button, Icon, IndexHero, V2PillButton, V2Ring, type IconName } from '@/shared/ui';

const CHECK: IconName = { ios: 'checkmark', android: 'check' };
const RING_SIZE = 88;
const RING_STROKE = 5;
const CHECK_SIZE = 36;

/**
 * The end of a category or entry (frame «AzkarCompleteV2», ADR 0149): the arch scene under the status bar, a close
 * button, a full gold ring with a check, «أتممت …» in Amiri and the count, then the two ways on, pinned at the bottom.
 * «البدء من جديد» resets the scope's progress for the current period.
 */
export function AzkarCompletion({
  title,
  progressText,
  onBack,
  onRestart,
  testID = 'azkar-completion',
}: {
  title: string;
  progressText: string;
  onBack: () => void;
  onRestart: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sideClear = useSideClear();
  // The finished state grows in (ADR 0031 §6; Reduce Motion: a fade).
  const entering = useScaleIn();
  const tone = theme.name === 'dark' ? 'gold' : 'brand';

  return (
    <Animated.View entering={entering} style={{ flex: 1 }} testID={testID}>
      {/* The arch is taller than a phone held sideways: the page scrolls, so both buttons stay in reach. */}
      <ScrollView {...HIDDEN_SCROLL_INDICATORS} contentContainerStyle={{ flexGrow: 1 }} testID={`${testID}-scroll`}>
        <IndexHero
          lastRead={
            <ArchPanel
              cover={
                <V2Ring fill={theme.colors.gold} progress={1} size={RING_SIZE} stroke={RING_STROKE} testID={`${testID}-ring`}>
                  <Icon color={theme.colors.goldInk} name={CHECK} size={CHECK_SIZE} />
                </V2Ring>
              }
              notes={[progressText]}
              testID={`${testID}-arch`}
              title={t('azkar.reader.completionTitle', { title })}
              titleIsHeader
              titleLines={2}
              titleSize={32}
            />
          }
          onBack={onBack}
          testID={`${testID}-hero`}
        />
        <View style={[sideClear, { flexGrow: 1 }]}>
          <View
            style={{
              alignSelf: 'center',
              flexGrow: 1,
              gap: theme.space[3],
              justifyContent: 'flex-end',
              maxWidth: CONTENT_COLUMN_MAX_WIDTH,
              paddingBottom: insets.bottom + theme.space[4],
              paddingHorizontal: theme.size.gutterHome,
              paddingTop: theme.space[4],
              width: '100%',
            }}
            testID={`${testID}-actions`}
          >
            <V2PillButton
              fullWidth
              label={t('azkar.reader.completionBack')}
              onPress={onBack}
              testID="azkar-completion-back"
              tone={tone}
            />
            <Button
              label={t('azkar.reader.restart')}
              onPress={onRestart}
              stretch
              testID="azkar-completion-restart"
              variant="secondary"
            />
          </View>
        </View>
      </ScrollView>
    </Animated.View>
  );
}
