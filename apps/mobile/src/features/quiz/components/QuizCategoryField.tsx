import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { UiText } from '@/shared/ui/UiText';
import { spokenComma } from '@/shared/ui/v2-tone';

const DOWN: IconName = { ios: 'chevron.down', android: 'expand_more' };

/** «القسم: كل الأقسام» in the run card (frame QuizHome): the category the questions come from; it opens the choice (ADR 0155). */
export function QuizCategoryField({ value, onPress, testID }: { value: string; onPress: () => void; testID?: string }) {
  const { t } = useTranslation();
  const { colors, radius } = useTheme();
  const comma = spokenComma(useLocale());
  const label = t('quiz.category.label');

  return (
    <Pressable
      accessibilityHint={t('quiz.category.hint')}
      accessibilityLabel={`${label}${comma}${value}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        backgroundColor: pressed ? colors.fillSecondary : colors.surface,
        borderColor: colors.cardStroke,
        borderRadius: radius.lg,
        borderWidth: 1,
        flexDirection: 'row',
        gap: 12,
        minHeight: 52,
        paddingHorizontal: 14,
        paddingVertical: 8,
      })}
      testID={testID}
    >
      <View style={{ flex: 1, gap: 1, minWidth: 0 }}>
        <UiText tone="muted" variant="label">
          {label}
        </UiText>
        <UiText variant="subhead" weight={600}>
          {value}
        </UiText>
      </View>
      <Icon color={colors.inkMuted} name={DOWN} size={18} />
    </Pressable>
  );
}
