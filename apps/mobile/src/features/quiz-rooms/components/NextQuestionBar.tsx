import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { V2ProgressBar } from '@/shared/ui/V2ProgressBar';
import { UiText } from '@/shared/ui/UiText';
import { useTheme } from '@/core/theme';

/** The steps the bar is drawn in: it re-renders only when it moves by one of them (about twenty times over the pause). */
const STEPS = 20;

/**
 * The bar under a reveal (frame QuizRoomReveal): it fills while the pause runs to the next question or the results, and the
 * label says what comes. `startsMs` and `endsMs` are the server's times; `now` reads the server's clock. Nothing runs when
 * the end is null. Reduce Motion and a screen reader get the label alone, with the bar at its place.
 */
export function NextQuestionBar({
  label,
  startsMs,
  endsMs,
  now,
  testID = 'next-question-bar',
}: {
  label: string;
  startsMs: number;
  endsMs: number | null;
  now: () => number;
  testID?: string;
}) {
  const { colors } = useTheme();
  const fractionAt = (at: number) => (endsMs === null || endsMs <= startsMs ? 0 : Math.min(1, Math.max(0, (at - startsMs) / (endsMs - startsMs))));
  const [step, setStep] = useState(() => Math.round(fractionAt(now()) * STEPS));

  useEffect(() => {
    if (endsMs === null) {
      return undefined;
    }
    const tick = () => {
      setStep(Math.round(fractionAt(now()) * STEPS));
    };
    tick();
    const id = setInterval(tick, 250);
    return () => {
      clearInterval(id);
    };
    // `fractionAt` reads only the start and end, which are the dependencies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startsMs, endsMs, now]);

  return (
    <View style={{ gap: 8 }} testID={testID}>
      <V2ProgressBar progress={step / STEPS} testID={`${testID}-bar`} />
      <UiText align="center" style={{ color: colors.inkMuted, fontSize: 14 }} variant="caption">
        {label}
      </UiText>
    </View>
  );
}
