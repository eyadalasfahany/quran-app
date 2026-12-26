import { Redirect, useLocalSearchParams } from 'expo-router';

import { MENU_TAB } from '@/core/navigation/go-back';
import { parseWorshipBook } from '@/features/worship-guide/data/bookLookup';
import { WorshipBookScreen } from '@/features/worship-guide/screens/WorshipBookScreen';

export default function WorshipBookRoute() {
  const { book } = useLocalSearchParams<{ book?: string }>();
  const parsed = parseWorshipBook(book);
  if (parsed === null) {
    return <Redirect href={MENU_TAB} />;
  }
  return <WorshipBookScreen book={parsed} />;
}
