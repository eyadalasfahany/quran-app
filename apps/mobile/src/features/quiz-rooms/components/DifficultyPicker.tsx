import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { OnboardingRadioCard } from '@/shared/ui/OnboardingRadioCard';

import type { RoomDifficultyName } from './types';

const LEVELS: readonly RoomDifficultyName[] = ['mixed', 'easy', 'medium', 'hard'];

/** The difficulty of a room's questions as radio cards: mixed (easy to hard), easy, medium, hard (plan §2). */
export function DifficultyPicker({
  value,
  onChange,
  testID = 'difficulty-picker',
}: {
  value: RoomDifficultyName;
  onChange: (next: RoomDifficultyName) => void;
  testID?: string;
}) {
  const { t } = useTranslation();

  return (
    <View accessibilityLabel={t('quizRooms.options.difficulty.title')} accessibilityRole="radiogroup" style={{ gap: 10 }} testID={testID}>
      {LEVELS.map((level) => (
        <OnboardingRadioCard
          key={level}
          density="regular"
          onPress={() => onChange(level)}
          selected={value === level}
          testID={`${testID}-${level}`}
          title={t(`quizRooms.difficulty.${level}`)}
        />
      ))}
    </View>
  );
}
