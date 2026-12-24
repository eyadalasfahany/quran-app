import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useLocale } from '@/core/i18n/useLocale';
import { Icon, type IconName, useContrastColors } from '@/shared/ui';
import { IndexCard } from '@/shared/ui/IndexCard';

import { countHadith } from '../counts';
import { runTitle } from '../titles';

const LIST_ICON: IconName = { ios: 'list.bullet', android: 'format_list_bulleted' };
const LIST_ICON_SIZE = 20;
/** The number badge's width, so the titles line up with `ChapterRow`. */
const ICON_BOX = 40;

/**
 * A run of hadith that belong to no chapter (ADR 0076, option B). It sits in the chapter list in place and opens those
 * hadith. The same shared card as `ChapterRow`, with a small muted list icon in the badge's place.
 */
export function ChapterRunRow({
  run,
  onPress,
  testID = 'chapter-run-row',
}: {
  run: { firstNumber: string; lastNumber: string; count: number };
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const colors = useContrastColors();
  const title = runTitle(run, locale, t);
  const count = countHadith(run.count, locale, t);

  return (
    <IndexCard
      accessibilityLabel={`${title}, ${count}`}
      chevron
      leading={
        <View style={{ alignItems: 'center', width: ICON_BOX }}>
          <Icon color={colors.inkMuted} name={LIST_ICON} size={LIST_ICON_SIZE} testID={`${testID}-icon`} />
        </View>
      }
      meta={count}
      onPress={onPress}
      testID={testID}
      title={title}
      titleLines={0}
      titleSize={20}
    />
  );
}
