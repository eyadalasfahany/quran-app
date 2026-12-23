import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';

const FLAG: IconName = { ios: 'flag', android: 'flag' };

/** «أبلغ عن خطأ في السؤال»: opens the suggestions form with the question in it (the caller navigates). */
export function ReportQuestionRow({ onReport, testID }: { onReport: () => void; testID?: string }) {
  const { t } = useTranslation();
  const { colors, opacity } = useTheme();
  const label = t('quiz.credit.report');

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onReport}
      style={({ pressed }) => ({
        alignItems: 'center',
        alignSelf: 'center',
        flexDirection: 'row',
        gap: 8,
        minHeight: 44,
        opacity: pressed ? opacity.pressed : 1,
        paddingHorizontal: 12,
      })}
      testID={testID}
    >
      <View>
        <Icon color={colors.inkMuted} name={FLAG} size={18} />
      </View>
      <UiText tone="muted" variant="subhead">
        {label}
      </UiText>
    </Pressable>
  );
}
