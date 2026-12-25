import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { TabIntroSheet } from '@/features/onboarding/components/TabIntroSheet';
import { type IconName, UiText } from '@/shared/ui';

const INFO: IconName = { ios: 'info', android: 'info' };

/** What a deed means (frame «MuhasabaAbout»): its name, its section and a sentence, in the app's intro sheet. */
export function MuhasabaAboutSheet({ visible, title, group, text, onDismiss }: { visible: boolean; title: string; group: string; text: string; onDismiss: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <TabIntroSheet
      icon={INFO}
      okLabel={t('muhasaba.about.ok')}
      onDismiss={onDismiss}
      slot={
        <View style={{ gap: theme.space[1] }}>
          <UiText style={{ color: theme.colors.goldInk }} variant="caption" weight={600}>
            {group}
          </UiText>
          <UiText testID="muhasaba-about-text" variant="body">
            {text}
          </UiText>
        </View>
      }
      testID="muhasaba-about"
      title={title}
      visible={visible}
    />
  );
}
