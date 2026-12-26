import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, type IconName, UiText } from '@/shared/ui';

import { QUESTION_TEXTS, type QuestionId } from '../data/questionTexts';
import { WorshipPassages } from './WorshipPassages';
import { WorshipSourceNote } from './WorshipSourceNote';

const CHEVRON_DOWN: IconName = { ios: 'chevron.down', android: 'keyboard_arrow_down' };
const CHEVRON_UP: IconName = { ios: 'chevron.up', android: 'keyboard_arrow_up' };

/**
 * One question of a worship guide (ADR 0157): a row that opens to show the fatwa's passages and their source. Closed at
 * first; its open state is its own.
 */
export function WorshipQuestionRow({ id, testID = `worship-question-${id}` }: { id: QuestionId; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const question = QUESTION_TEXTS[id];

  return (
    <View testID={testID}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((current) => !current)}
        style={({ pressed }) => [
          {
            alignItems: 'center',
            flexDirection: 'row',
            gap: theme.space[3],
            minHeight: 56,
            paddingHorizontal: theme.space[4],
            paddingVertical: 14,
          },
          pressed ? { backgroundColor: theme.colors.fillSecondary } : null,
        ]}
        testID={`${testID}-header`}
      >
        <UiText style={{ flex: 1 }} variant="subhead" weight={500}>
          {t(`worshipGuide.questions.${id}`)}
        </UiText>
        <Icon color={theme.colors.inkMuted} name={open ? CHEVRON_UP : CHEVRON_DOWN} size={16} />
      </Pressable>
      {open ? (
        <View
          style={{ gap: theme.space[3], paddingBottom: theme.space[4], paddingHorizontal: theme.space[4] }}
          testID={`${testID}-body`}
        >
          <WorshipPassages passages={question.passages} testID={`${testID}-passages`} />
          <WorshipSourceNote source={question.page} />
        </View>
      ) : null}
    </View>
  );
}
