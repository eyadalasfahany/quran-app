import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import {
  arabicTextDirection,
  displayText,
  Icon,
  IconButton,
  ArchNumberBadge,
  QuranText,
  UiText,
  useContrastColors,
} from '@/shared/ui';

import { AzkarCountChip } from './AzkarCountChip';

const CHECK = { ios: 'checkmark', android: 'check' } as const;
const TOGGLE_OFF = { ios: 'circle', android: 'radio_button_unchecked' } as const;
const TOGGLE_ON = { ios: 'checkmark.circle.fill', android: 'check_circle', androidFilled: true } as const;
/** The 44 pt touch target reaches into the card's padding, so the circle lines up with the frame's. */
const TOGGLE_OUTSET = -10;
/** A dhikr already done stays readable but steps back (frame «AzkarCategoryV2»). */
const DONE_OPACITY = 0.6;

/**
 * One dhikr on a category or favourites list (frames «AzkarCategoryV2» and «DuasCategoryV2»): the arch number badge, a
 * two-line preview of the Arabic text, and at the end the sourced count chip, the completed mark, or a custom action
 * (the favourites bookmark). With `onToggleDone` the end holds a mark button instead of the plain done icon (the person
 * marks a dhikr read outside the app); the card's own accessibility action toggles it too. A list preview may clamp to two
 * lines (tail ellipsis); the reader never does.
 * - `quranText`: the stored verse text in the Quran face. It is never clamped or ellipsized.
 * - `quranReference`: «سورة البقرة · ٢٥٥» in the UI font, a muted caption under the text when there is one, alone otherwise.
 * - `category`: a small muted line under everything (the favourites list's Duas topic, or the Azkar occasion).
 * The card label reads the preview, the Quran text, then the reference.
 */
export function AzkarItemCard({
  number,
  preview,
  quranText = null,
  quranReference = null,
  category = null,
  requiredCount,
  done = false,
  action,
  onPress,
  onToggleDone,
  label,
  testID = 'azkar-item-card',
}: {
  number: number;
  preview: string | null;
  /** The verse text of a Quranic dua, as stored. Rendered in the Quran face, never truncated. */
  quranText?: string | null;
  /** «سورة البقرة · ٢٥٥» for an entry with a Quran passage: shown under the text, or alone without one. */
  quranReference?: string | null;
  /** The muted category line under the card's text, or null. */
  category?: string | null;
  /** The sourced count, or null. Never shown as 1 (ADR 0031 §6). */
  requiredCount: number | null;
  done?: boolean;
  action?: ReactNode;
  onPress: () => void;
  /** Marks the dhikr done, or not done, by hand. Omitted, the card shows its plain done icon. */
  onToggleDone?: () => void;
  /** The card's accessibility label: the preview unless the caller names it. */
  label?: string;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const locale = useLocale();
  const shown = [preview, quranText, quranReference].filter((part): part is string => Boolean(part)).join(', ');
  const accessibleLabel =
    label ??
    `${formatNumber(number, locale)}${shown ? `, ${shown}` : ''}${category ? `, ${category}` : ''}${done ? `, ${t('azkar.browse.completed')}` : ''}`;
  const referenceIsCaption = preview !== null || quranText !== null;
  const toggleLabel = t(done ? 'azkar.browse.markUndone' : 'azkar.browse.markDone', { number: formatNumber(number, locale) });

  return (
    <Pressable
      accessibilityActions={onToggleDone ? [{ name: 'toggleDone', label: toggleLabel }] : undefined}
      accessibilityLabel={accessibleLabel}
      accessibilityRole="button"
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'toggleDone') {
          onToggleDone?.();
        }
      }}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'flex-start',
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.cardStroke,
        borderRadius: theme.radius.hero,
        borderWidth: theme.stroke.hairline,
        flexDirection: 'row',
        gap: theme.space[3],
        minHeight: theme.size.touchTarget,
        opacity: pressed ? theme.opacity.pressed : 1,
        paddingHorizontal: theme.space[4],
        paddingVertical: 14,
      })}
      testID={testID}
    >
      <ArchNumberBadge number={number} testID={`${testID}-medallion`} />
      <View style={{ flex: 1, gap: theme.space[1], opacity: done && action === undefined ? DONE_OPACITY : 1 }} testID={`${testID}-text`}>
        {preview ? (
          <UiText ellipsizeMode="tail" numberOfLines={2} style={[displayText('readerPreview'), arabicTextDirection]} variant="body">
            {preview}
          </UiText>
        ) : null}
        {quranText ? (
          <QuranText align="start" testID={`${testID}-quran-text`} variant="quranResult">
            {quranText}
          </QuranText>
        ) : null}
        {quranReference ? (
          referenceIsCaption ? (
            <UiText numberOfLines={1} style={{ color: colors.inkMuted }} testID={`${testID}-quran-reference`} variant="caption">
              {quranReference}
            </UiText>
          ) : (
            <UiText numberOfLines={2} style={{ color: colors.inkMuted }} testID={`${testID}-quran-reference`} variant="body">
              {quranReference}
            </UiText>
          )
        ) : null}
        {category ? (
          <UiText numberOfLines={1} style={{ color: colors.inkMuted }} testID={`${testID}-category`} variant="caption">
            {category}
          </UiText>
        ) : null}
      </View>
      {action === undefined ? null : <View style={{ alignSelf: 'center' }}>{action}</View>}
      {action === undefined && requiredCount !== null ? (
        <View style={{ alignSelf: 'center' }}>
          <AzkarCountChip count={requiredCount} />
        </View>
      ) : null}
      {action === undefined && onToggleDone ? (
        <View style={{ alignSelf: 'center', marginEnd: TOGGLE_OUTSET }}>
          <IconButton
            icon={done ? TOGGLE_ON : TOGGLE_OFF}
            iconSize={24}
            label={toggleLabel}
            onPress={onToggleDone}
            testID={`${testID}-toggle`}
            tone={done ? 'gold' : 'muted'}
          />
        </View>
      ) : null}
      {action === undefined && done && onToggleDone === undefined ? (
        <View style={{ alignSelf: 'center' }}>
          <Icon color={theme.colors.goldInk} name={CHECK} size={20} testID={`${testID}-done`} />
        </View>
      ) : null}
    </Pressable>
  );
}
