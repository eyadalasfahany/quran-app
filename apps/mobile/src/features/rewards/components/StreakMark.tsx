import { View } from 'react-native';

import { useTheme } from '@/core/theme';

import type { DayState } from '../data/streak';

/**
 * One day's mark, drawn by shape as well as colour: read is solid, made up before noon is solid with a gold ring, paused is
 * a dashed ring, missed is a track-coloured dot, today is a brand ring, and a day with no state is a track dot. The words
 * for each day come from the day labels, never from the colour.
 */
export function StreakMark({ state, size = 10, testID }: { state: DayState; size?: number; testID?: string }) {
  const { colors } = useTheme();
  const base = { borderRadius: size / 2, height: size, width: size, boxSizing: 'border-box' as const };
  const style = (() => {
    switch (state) {
      case 'read':
        return { ...base, backgroundColor: colors.brand };
      case 'makeup':
        return { ...base, backgroundColor: colors.brand, borderColor: colors.goldBright, borderWidth: 2 };
      case 'paused':
        return { ...base, borderColor: colors.inkMuted, borderStyle: 'dashed' as const, borderWidth: 1.5 };
      case 'today':
        return { ...base, backgroundColor: colors.brand, borderColor: colors.brand, borderWidth: 2 };
      default:
        return { ...base, backgroundColor: colors.cardStroke };
    }
  })();

  return <View accessible={false} style={style} testID={testID} />;
}
