import { Redirect, useLocalSearchParams } from 'expo-router';

import { MENU_TAB } from '@/core/navigation/go-back';
import { bookChapters, parseChapterIndex, parseWorshipBook } from '@/features/worship-guide/data/bookLookup';
import { WorshipBookChapterScreen } from '@/features/worship-guide/screens/WorshipBookChapterScreen';

export default function WorshipBookChapterRoute() {
  const { book, chapter } = useLocalSearchParams<{ book?: string; chapter?: string }>();
  const parsed = parseWorshipBook(book);
  const index = parsed === null ? null : parseChapterIndex(chapter, bookChapters(parsed).length);
  if (parsed === null || index === null) {
    return <Redirect href={MENU_TAB} />;
  }
  return <WorshipBookChapterScreen book={parsed} index={index} />;
}
