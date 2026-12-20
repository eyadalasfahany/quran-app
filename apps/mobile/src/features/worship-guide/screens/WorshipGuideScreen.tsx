import { useState } from 'react';
import { View } from 'react-native';

import { ContentColumn } from '@/core/layout';
import { goBackOr, MENU_TAB } from '@/core/navigation/go-back';
import { useTheme } from '@/core/theme';
import { Screen } from '@/shared/ui';

import type { GuideTab } from '../data/steps';
import { WorshipStepPanel } from './WorshipStepPanel';

/**
 * One worship guide (ADR 0121): its top bar, the step strip and the steps, opened from its own Menu row. The guide
 * keeps its step while the screen is open. Composition only.
 */
export function WorshipGuideScreen({ guide }: { guide: GuideTab }) {
  const theme = useTheme();
  const [index, setIndex] = useState(0);
  const close = () => goBackOr(MENU_TAB);

  return (
    <Screen testID={`screen-worship-guide-${guide}`}>
      <ContentColumn gutter={0}>
        <View style={{ flex: 1, paddingTop: theme.space[2] }}>
          <WorshipStepPanel index={index} onClose={close} onIndexChange={setIndex} tab={guide} />
        </View>
      </ContentColumn>
    </Screen>
  );
}
