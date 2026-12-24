import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { SegmentedControl, type SegmentedOption } from '@/shared/ui/SegmentedControl';
import { StepperRow } from '@/shared/ui/StepperRow';
import { V2GroupTitle } from '@/shared/ui/V2GroupTitle';
import { UiText } from '@/shared/ui/UiText';
import { V2ListGroup } from '@/shared/ui/V2ListGroup';
import { V2ListRow } from '@/shared/ui/V2ListRow';

import { OptionCards } from './OptionCards';
import type {
  RoomModeName,
  RoomOptionsView,
  RoomQuestionCountValue,
  RoomSecondsValue,
  RoomVisibilityName,
} from './types';

export type RoomOptionsFormValue = RoomOptionsView & { visibility: RoomVisibilityName };

const MEMBER_MIN = 2;
const MEMBER_MAX = 10;
const SECONDS: readonly RoomSecondsValue[] = [10, 15, 20, 30];
const QUESTIONS: readonly RoomQuestionCountValue[] = [5, 10, 20];

/**
 * Every option of a room, for the create screen and the lobby's options (frame QuizRoomCreate). The member limit cannot go
 * below `minMembers` (the people already in the room). Categories and difficulty open their own pickers through
 * `onPickCategories` and `onPickDifficulty`; the screen gives their shown values as `categoriesValue`. `showVisibility` is
 * on at creation only: a room's privacy cannot change once it is made.
 */
export function RoomOptionsForm({
  value,
  onChange,
  minMembers,
  showVisibility,
  categoriesValue,
  difficultyValue,
  onPickCategories,
  onPickDifficulty,
  testID = 'room-options-form',
}: {
  value: RoomOptionsFormValue;
  onChange: (patch: Partial<RoomOptionsFormValue>) => void;
  minMembers: number;
  showVisibility: boolean;
  categoriesValue: string;
  difficultyValue: string;
  /** Left out while the phone has no categories to show (before the questions are downloaded). */
  onPickCategories?: () => void;
  onPickDifficulty: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const floor = Math.max(MEMBER_MIN, minMembers);
  const heading = (text: string) => <V2GroupTitle title={text} tone="gold" />;

  return (
    <View style={{ gap: 14 }} testID={testID}>
      {showVisibility ? (
        <>
          {heading(t('quizRooms.options.visibility.title'))}
          <OptionCards
            items={[
              { key: 'private', title: t('quizRooms.visibility.private'), line: t('quizRooms.visibility.privateLine') },
              { key: 'public', title: t('quizRooms.visibility.public'), line: t('quizRooms.visibility.publicLine') },
            ]}
            label={t('quizRooms.options.visibility.title')}
            onChange={(visibility: RoomVisibilityName) => onChange({ visibility })}
            testID={`${testID}-visibility`}
            value={value.visibility}
          />
        </>
      ) : null}
      {heading(t('quizRooms.options.players.title'))}
      <OptionCards
        items={[
          { key: 'solo', title: t('quizRooms.teams.solo'), line: t('quizRooms.teams.soloLine') },
          { key: 'teams', title: t('quizRooms.teams.two'), line: t('quizRooms.teams.twoLine') },
        ]}
        label={t('quizRooms.options.players.title')}
        onChange={(key: 'solo' | 'teams') => onChange({ teams: key === 'teams' })}
        testID={`${testID}-teams`}
        value={value.teams ? 'teams' : 'solo'}
      />
      {heading(t('quizRooms.options.mode.title'))}
      <OptionCards
        items={[
          { key: 'timed', title: t('quizRooms.mode.timed'), line: t('quizRooms.mode.timedLine') },
          { key: 'fastest', title: t('quizRooms.mode.fastest'), line: t('quizRooms.mode.fastestLine') },
        ]}
        label={t('quizRooms.options.mode.title')}
        onChange={(mode: RoomModeName) => onChange({ mode })}
        testID={`${testID}-mode`}
        value={value.mode}
      />
      {heading(t('quizRooms.options.seconds.title'))}
      <SegmentedControl
        label={t('quizRooms.options.seconds.title')}
        onChange={(key: string) => onChange({ seconds: Number(key) as RoomSecondsValue })}
        options={SECONDS.map((seconds): SegmentedOption<string> => ({ key: String(seconds), label: formatNumber(seconds, locale) }))}
        testID={`${testID}-seconds`}
        value={String(value.seconds)}
      />
      {heading(t('quizRooms.options.questions.title'))}
      <SegmentedControl
        label={t('quizRooms.options.questions.title')}
        onChange={(key: string) => onChange({ questionCount: Number(key) as RoomQuestionCountValue })}
        options={QUESTIONS.map((count): SegmentedOption<string> => ({ key: String(count), label: formatNumber(count, locale) }))}
        testID={`${testID}-questions`}
        value={String(value.questionCount)}
      />
      <V2ListGroup testID={`${testID}-rows`}>
        <StepperRow
          decreaseLabel={t('quizRooms.options.members.less')}
          increaseLabel={t('quizRooms.options.members.more')}
          label={t('quizRooms.options.members.title')}
          max={MEMBER_MAX}
          min={floor}
          onDecrease={() => onChange({ memberLimit: Math.max(floor, value.memberLimit - 1) })}
          onIncrease={() => onChange({ memberLimit: Math.min(MEMBER_MAX, value.memberLimit + 1) })}
          testID={`${testID}-members`}
          value={value.memberLimit}
        />
        {onPickCategories === undefined ? null : (
          <V2ListRow
            onPress={onPickCategories}
            testID={`${testID}-categories`}
            title={t('quizRooms.options.categories.title')}
            trailing={<RowValue text={categoriesValue} />}
          />
        )}
        <V2ListRow
          onPress={onPickDifficulty}
          testID={`${testID}-difficulty`}
          title={t('quizRooms.options.difficulty.title')}
          trailing={<RowValue text={difficultyValue} />}
        />
      </V2ListGroup>
    </View>
  );
}

/** A row's chosen value, small and muted before the chevron (frame QuizRoomCreate). */
function RowValue({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <UiText style={{ color: colors.inkMuted, fontSize: 14 }} variant="caption">
      {text}
    </UiText>
  );
}
