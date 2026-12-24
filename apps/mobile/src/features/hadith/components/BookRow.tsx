import { useTranslation } from 'react-i18next';

import { useLocale } from '@/core/i18n/useLocale';
import type { ViewMode } from '@/core/storage/view-mode';
import { ArchTile, Icon, useContrastColors } from '@/shared/ui';

import { countHadith } from '../counts';
import { formatHadithNumber } from '../format';
import { bookTitle } from '../titles';

const CHEVRON = { ios: 'chevron.right', android: 'chevron_right' } as const;
const CHEVRON_SIZE = 16;

/**
 * A book of a collection (frame HadithCollBooks): a thin wrapper on ArchTile. The gold arch badge carries the book number,
 * the title sits under it, the hadith count is the meta line, and a chevron ends a list row.
 */
export function BookRow({
  book,
  mode = 'list',
  onPress,
  testID = 'book-row',
}: {
  book: { bookNumber: string; titleAr: string | null; titleEn: string | null; hadithCount: number };
  mode?: ViewMode;
  onPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const colors = useContrastColors();
  const title = bookTitle(book, locale, t);
  const count = countHadith(book.hadithCount, locale, t);
  const grid = mode === 'grid';

  return (
    <ArchTile
      accessibilityLabel={`${title}, ${count}`}
      action={grid ? undefined : <Icon color={colors.inkMuted} mirrorInRtl name={CHEVRON} size={CHEVRON_SIZE} testID={`${testID}-chevron`} />}
      label={formatHadithNumber(book.bookNumber, locale)}
      meta={count}
      mode={mode}
      onPress={onPress}
      testID={testID}
      title={title}
    />
  );
}
