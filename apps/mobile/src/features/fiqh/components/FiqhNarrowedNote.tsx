// The narrowed answer's note under its summary, and the «ابحث في كل المذاهب» pill (frame FiqhNarrowedAnswer).
// The note says which sources were searched alone; the button asks the same question again with every source.
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText, useContrastColors } from '@/shared/ui';

import type { FiqhBranch } from '../api/fiqh-api';

// The frame's pill: 18 px across (no space token), a 44 pt tall target, the text at 15/20 semibold.
const BUTTON_PADDING_X = 18;
const BUTTON_MIN_HEIGHT = 44;
const BUTTON_TEXT_LINE_HEIGHT = 20;

export function FiqhNarrowedNote({
  branches,
  onSearchAll,
  searchAllDisabled = false,
  testID = 'fiqh-narrowed-note',
}: {
  branches: FiqhBranch[];
  onSearchAll?: () => void;
  searchAllDisabled?: boolean;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();

  const sources = branches.map((branch) => t(`fiqh.branch.${branch}`)).join(t('fiqh.narrowed.separator'));
  // One madhhab reads with its own name; fatwas (not a madhhab) and several sources read with the list.
  const onlyMadhhab = branches.length === 1 && branches[0] !== 'fatwas' ? branches[0] : undefined;
  const note =
    onlyMadhhab !== undefined
      ? t('fiqh.narrowed.noteOne', { source: t(`fiqh.branch.${onlyMadhhab}`) })
      : t('fiqh.narrowed.noteOther', { sources });

  return (
    <View style={{ alignItems: 'flex-start', gap: theme.space[2] }} testID={testID}>
      <UiText style={{ lineHeight: 19 }} tone="muted" variant="caption" weight={400}>
        {note}
      </UiText>
      {onSearchAll ? (
        <Pressable
          accessibilityLabel={t('fiqh.narrowed.searchAll')}
          accessibilityRole="button"
          accessibilityState={{ disabled: searchAllDisabled }}
          disabled={searchAllDisabled}
          onPress={onSearchAll}
          style={({ pressed }) => ({
            alignItems: 'center',
            backgroundColor: theme.colors.surfaceRaised,
            borderColor: colors.cardStroke,
            borderRadius: theme.radius.pill,
            borderWidth: theme.stroke.hairline,
            justifyContent: 'center',
            minHeight: BUTTON_MIN_HEIGHT,
            opacity: searchAllDisabled ? theme.opacity.disabled : pressed ? theme.opacity.pressed : 1,
            paddingHorizontal: BUTTON_PADDING_X,
          })}
          testID={`${testID}-search-all`}
        >
          <UiText style={{ lineHeight: BUTTON_TEXT_LINE_HEIGHT }} tone="brand" variant="subhead" weight={600}>
            {t('fiqh.narrowed.searchAll')}
          </UiText>
        </Pressable>
      ) : null}
    </View>
  );
}
