import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon } from '@/shared/ui/Icon';
import { arabicTextDirection } from '@/shared/ui/textStyles';
import { UiText } from '@/shared/ui/UiText';
import { V2Card } from '@/shared/ui/V2Card';

import { memberDisplayName } from '../copy/member-name';
import { spokenList } from '../copy/spoken';
import { AvatarStack } from './AvatarStack';
import { NoAnswerLine } from './NoAnswerLine';
import type { PlayedQuestionView } from './types';

const MARK = 22;
/** More than this many players on one option stand under its text. */
const INLINE = 5;
const CHECK = { ios: 'checkmark', android: 'check' } as const;

/**
 * One question of the finished game (frame QuizRoomAnswers): its number and text, the options with the right one ticked, the
 * players on what each of them chose, and who did not answer. Memoised for the list.
 */
function PlayedQuestionCardInner({ question, testID = 'played-question' }: { question: PlayedQuestionView; testID?: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { colors } = useTheme();

  return (
    <V2Card style={{ gap: 12 }} testID={testID}>
      <View>
        <UiText style={{ color: colors.goldInk, fontSize: 12 }} variant="caption" weight={600}>
          {t('quizRooms.results.question', { number: formatNumber(question.number, locale) })}
        </UiText>
        <UiText accessibilityRole="header" style={{ ...arabicTextDirection, fontSize: 21, lineHeight: 36 }} variant="displaySm">
          {question.text}
        </UiText>
      </View>
      <View style={{ gap: 6 }}>
        {question.options.map((option) => {
          const names = option.players.map((player) => memberDisplayName(player.name, t(`quizRooms.icon.${player.icon}`)));
          const stack = option.players.length === 0 ? null : <AvatarStack members={option.players} surface={colors.surfaceRaised} testID={`${testID}-option-${option.position}-members`} />;
          return (
            <View
              accessibilityLabel={spokenList(
                [option.text, option.right ? t('quiz.option.right') : null, names.length === 0 ? null : t('quizRooms.reveal.chosenBy', { names: spokenList(names, locale) })],
                locale,
              )}
              accessible
              key={option.position}
              style={{ alignItems: 'center', flexDirection: 'row', gap: 10, minHeight: 36 }}
              testID={`${testID}-option-${option.position}`}
            >
              <View
                style={{
                  alignItems: 'center',
                  backgroundColor: option.right ? colors.brand : 'transparent',
                  borderColor: option.right ? colors.brand : colors.cardStroke,
                  borderRadius: MARK / 2,
                  borderWidth: 1.5,
                  height: MARK,
                  justifyContent: 'center',
                  width: MARK,
                }}
              >
                {option.right ? <Icon color={colors.onBrand} name={CHECK} size={13} /> : null}
              </View>
              <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
                <UiText style={{ ...arabicTextDirection, fontSize: 15, lineHeight: 24 }} variant="body" weight={option.right ? 600 : 400}>
                  {option.text}
                </UiText>
                {option.players.length > INLINE ? stack : null}
              </View>
              {option.players.length > INLINE ? null : stack}
            </View>
          );
        })}
      </View>
      <NoAnswerLine members={question.silent} surface={colors.surfaceRaised} testID={`${testID}-silent`} />
    </V2Card>
  );
}

export const PlayedQuestionCard = memo(PlayedQuestionCardInner);
