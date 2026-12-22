import { Pressable, View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { spokenComma } from '@/shared/ui/v2-tone';
import { UiText } from '@/shared/ui/UiText';
import { V2ProgressBar } from '@/shared/ui/V2ProgressBar';

import type { BadgeView } from '../state/contract';

import { BadgeMedal } from './BadgeMedal';

const CHEVRON: IconName = { ios: 'chevron.right', android: 'chevron_right' };

/**
 * One of the three badges you are closest to, as the frame's row: a 44 pt medal, the title, then either the progress with
 * its bar and a chevron, or, before the first step, the description with the count at the end edge and no chevron. A
 * secret badge never shows its title here. The label carries the title and the progress, so both are read aloud.
 */
export function NearestBadgeRow({
  view,
  title,
  description,
  progress,
  secretLabel,
  hiddenMark,
  onOpen,
}: {
  view: BadgeView;
  title: string;
  description: string;
  /** The progress in words («قرأت ٩٢ من ١٠٠ صفحة» or «٢٦ من ٣٠»). */
  progress: string;
  secretLabel: string;
  hiddenMark: string;
  onOpen: (id: string) => void;
}) {
  const { colors } = useTheme();
  const locale = useLocale();
  const comma = spokenComma(locale);
  const { def, progress: counts, state } = view;
  const secret = state === 'secret';
  const started = counts.value > 0;
  const fraction = counts.target > 0 ? Math.min(counts.value / counts.target, 1) : 0;

  return (
    <Pressable
      accessibilityLabel={secret ? secretLabel : `${title}${comma}${progress}`}
      accessibilityRole="button"
      onPress={() => onOpen(def.id)}
      style={{ alignItems: 'center', flexDirection: 'row', gap: 12, minHeight: 44, paddingHorizontal: 16, paddingVertical: 10 }}
      testID={`nearest-${def.id}`}
    >
      <BadgeMedal art={def.art} hiddenMark={hiddenMark} size={44} state={secret ? 'hidden' : 'locked'} tier={def.tier} />
      <View style={{ flex: 1, gap: 3, minWidth: 0 }}>
        <UiText variant="subhead" weight={500}>
          {secret ? hiddenMark : title}
        </UiText>
        {secret ? null : (
          <UiText tone="muted" variant="label">
            {started ? progress : description}
          </UiText>
        )}
        {secret || !started ? null : (
          <View style={{ marginTop: 4 }}>
            <V2ProgressBar height={5} progress={fraction} testID={`nearest-bar-${def.id}`} />
          </View>
        )}
      </View>
      {secret || started ? null : (
        <UiText tone="muted" variant="label" testID={`nearest-count-${def.id}`}>
          {progress}
        </UiText>
      )}
      {secret || !started ? null : <Icon color={colors.inkMuted} mirrorInRtl name={CHEVRON} size={18} testID="nearest-chevron" />}
    </Pressable>
  );
}
