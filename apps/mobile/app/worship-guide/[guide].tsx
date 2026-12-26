import { Redirect, useLocalSearchParams } from 'expo-router';

import { MENU_TAB } from '@/core/navigation/go-back';
import { worshipInitial } from '@/features/worship-guide/data/deepLink';
import { parseWorshipGuide } from '@/features/worship-guide/data/guides';
import { WorshipGuideScreen } from '@/features/worship-guide/screens/WorshipGuideScreen';

export default function WorshipGuideRoute() {
  const { guide, step, question } = useLocalSearchParams<{ guide?: string; step?: string; question?: string }>();
  const parsed = parseWorshipGuide(guide);
  if (parsed === null) {
    return <Redirect href={MENU_TAB} />;
  }
  return <WorshipGuideScreen guide={parsed} initial={worshipInitial(parsed, step, question)} />;
}
