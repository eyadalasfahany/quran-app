import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { ModalSheet } from '@/features/reader/components/ModalSheet';
import { Button } from '@/shared/ui/Button';
import { SheetTitle } from '@/shared/ui/SheetTitle';

import { CategoriesPicker } from './CategoriesPicker';
import { DifficultyPicker } from './DifficultyPicker';
import { RoomActionButton } from './RoomActionButton';
import { RoomOptionsForm } from './RoomOptionsForm';
import type { RoomCategoryView, RoomOptionsView } from './types';

export type RoomOptionsPage = 'all' | 'categories' | 'difficulty';

/** How a room's categories read on the row: «الكل», or how many. */
export function useCategoriesValue(selected: readonly string[]): string {
  const { t } = useTranslation();
  const locale = useLocale();
  return selected.length === 0 ? t('quizRooms.categoriesAll') : formatNumber(selected.length, locale);
}

/**
 * The room's options in a sheet: every option (the lobby's «خيارات اللعب») or one page of it (the categories or the
 * difficulty, from the create screen). The categories and the difficulty open in the same sheet, never a sheet over a sheet.
 * The changes are kept here and sent once, on «تم»: each change of a room's options clears everyone's «أنا جاهز». Mount it
 * with a `key` for each opening, so it starts from the room's options.
 */
export function RoomOptionsSheet({
  value,
  page: only = 'all',
  minMembers,
  categories,
  onDone,
  onClose,
  onHidden,
  visible = true,
  testID = 'room-options-sheet',
}: {
  value: RoomOptionsView;
  page?: RoomOptionsPage;
  minMembers: number;
  categories: readonly RoomCategoryView[];
  onDone: (next: RoomOptionsView) => void;
  onClose: () => void;
  /** The sheet has left the screen, however it was closed. */
  onHidden?: () => void;
  /** False slides it away (the game started). Unmount it only once it has hidden. */
  visible?: boolean;
  testID?: string;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(value);
  const [page, setPage] = useState<RoomOptionsPage>(only);
  const categoriesValue = useCategoriesValue(draft.categories);
  const title =
    page === 'categories'
      ? t('quizRooms.options.categories.title')
      : page === 'difficulty'
        ? t('quizRooms.options.difficulty.title')
        : t('quizRooms.room.optionsTitle');
  const inner = page !== only;

  return (
    <ModalSheet
      footer={(sheet) => (
        <RoomActionButton
          label={t('quizRooms.identity.done')}
          onPress={() => (inner ? setPage(only) : sheet.closeThen(() => onDone(draft)))}
          testID={`${testID}-done`}
        />
      )}
      header={<SheetTitle testID={`${testID}-title`}>{title}</SheetTitle>}
      initialDetent="full"
      label={title}
      onClose={onClose}
      onHidden={onHidden}
      testID={testID}
      visible={visible}
    >
      <View style={{ gap: 14 }}>
        {inner ? <Button label={t('quizRooms.join.back')} onPress={() => setPage(only)} size="small" testID={`${testID}-back`} variant="ghost" /> : null}
        {page === 'categories' ? (
          <CategoriesPicker categories={categories} onChange={(next) => setDraft({ ...draft, categories: next })} selected={draft.categories} testID={`${testID}-categories`} />
        ) : page === 'difficulty' ? (
          <DifficultyPicker onChange={(difficulty) => setDraft({ ...draft, difficulty })} testID={`${testID}-difficulty`} value={draft.difficulty} />
        ) : (
          <RoomOptionsForm
            categoriesValue={categoriesValue}
            difficultyValue={t(`quizRooms.difficulty.${draft.difficulty}`)}
            minMembers={minMembers}
            onChange={({ visibility: _visibility, ...patch }) => setDraft({ ...draft, ...patch })}
            onPickCategories={categories.length === 0 ? undefined : () => setPage('categories')}
            onPickDifficulty={() => setPage('difficulty')}
            showVisibility={false}
            testID={`${testID}-form`}
            value={{ ...draft, visibility: 'private' }}
          />
        )}
      </View>
    </ModalSheet>
  );
}
