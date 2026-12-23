import { Redirect, useLocalSearchParams } from 'expo-router';

import { MENU_TAB } from '@/core/navigation/go-back';
import { parseWorshipGuide } from '@/features/worship-guide/data/guides';
import { WorshipGuideScreen } from '@/features/worship-guide/screens/WorshipGuideScreen';

export default function WorshipGuideRoute() {
  const { guide } = useLocalSearchParams<{ guide?: string }>();
  const parsed = parseWorshipGuide(guide);
  if (parsed === null) {
    return <Redirect href={MENU_TAB} />;
  }
  return <WorshipGuideScreen guide={parsed} />;
}
