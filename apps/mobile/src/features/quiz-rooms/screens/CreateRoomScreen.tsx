import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { goBackOr } from '@/core/navigation/go-back';

import { IdentitySheet } from '../components/IdentitySheet';
import { RoomActionButton } from '../components/RoomActionButton';
import { RoomErrorText } from '../components/RoomErrorText';
import { RoomHowToSheet } from '../components/RoomHowToSheet';
import { RoomOptionsForm, type RoomOptionsFormValue } from '../components/RoomOptionsForm';
import { RoomOptionsSheet, useCategoriesValue } from '../components/RoomOptionsSheet';
import { RoomPage } from '../components/RoomPage';
import { RoomTopBar } from '../components/RoomTopBar';
import { SwitchRoomDialog } from '../components/SwitchRoomDialog';
import type { RoomIconName } from '../components/types';
import { inlineFailureKey } from '../data/failure-copy';
import { getRoomSession } from '../data/instance';
import { mmkvKeyValue, rememberedIdentity } from '../data/local-store';
import { useFirstTimeHowTo } from '../hooks/useFirstTimeHowTo';
import { useRoomCategories } from '../hooks/useRoomCategories';
import { useRoomEntry } from './useRoomEntry';
import { iconItemsFor } from './useRoomIdentity';

const DEFAULT_FORM: RoomOptionsFormValue = {
  visibility: 'private',
  mode: 'timed',
  teams: false,
  seconds: 10,
  questionCount: 10,
  memberLimit: 10,
  categories: [],
  difficulty: 'mixed',
};

type Sheet = 'howTo' | 'identity' | 'categories' | 'difficulty';

/**
 * «غرفة جديدة» (frame QuizRoomCreate): the room's options, then «أنشئ غرفة». The first time, «كيف نلعب؟» opens by itself, and a
 * phone with no icon yet picks one before its first room; the last icon and name are remembered.
 */
export function CreateRoomScreen() {
  const { t } = useTranslation();
  const categories = useRoomCategories();
  const session = getRoomSession();
  const entry = useRoomEntry();
  const [form, setForm] = useState(DEFAULT_FORM);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  // Never in place of a sheet the person has already opened.
  useFirstTimeHowTo(() => setSheet((open) => open ?? 'howTo'));
  const [identity, setIdentity] = useState<{ icon: RoomIconName | null; name: string }>(() => {
    const held = rememberedIdentity(mmkvKeyValue);
    return { icon: held.icon, name: held.name ?? '' };
  });
  const categoriesValue = useCategoriesValue(form.categories);
  const iconName = (icon: RoomIconName) => t(`quizRooms.icon.${icon}`);

  const create = () => {
    const { visibility, ...options } = form;
    const name = identity.name.trim();
    void entry.enter(() =>
      session.create({
        visibility,
        options: { ...options, categories: [...options.categories] },
        icon: identity.icon ?? undefined,
        name: name.length === 0 ? undefined : name,
      }),
    );
  };

  return (
    <RoomPage
      footer={
        <>
          {entry.failure === null ? null : <RoomErrorText testID="create-room-error" text={t(inlineFailureKey(entry.failure))} />}
          <RoomActionButton
            disabled={entry.busy}
            label={t(entry.busy ? 'quizRooms.create.creating' : 'quizRooms.create.action')}
            onPress={() => (identity.icon === null ? setSheet('identity') : create())}
            testID="create-room-submit"
          />
        </>
      }
      header={<RoomTopBar onBack={() => goBackOr('/quiz')} onHelp={() => setSheet('howTo')} testID="create-room-bar" title={t('quizRooms.create.title')} />}
      overlay={
        <>
          <RoomHowToSheet initialPart="create" onDismiss={() => setSheet(null)} visible={sheet === 'howTo'} />
          <IdentitySheet
            doneLabel={t('quizRooms.create.action')}
            icon={identity.icon}
            iconLabel={t('quizRooms.identity.iconLabel')}
            items={iconItemsFor(iconName, null)}
            name={identity.name}
            nameHelper={identity.icon === null ? '' : t('quizRooms.identity.nameHelper', { name: iconName(identity.icon) })}
            nameLabel={t('quizRooms.identity.nameLabel')}
            namePlaceholder={identity.icon === null ? '' : iconName(identity.icon)}
            onClose={() => setSheet(null)}
            onDone={() => {
              setSheet(null);
              create();
            }}
            onIconChange={(icon) => setIdentity((current) => ({ ...current, icon }))}
            onNameChange={(name) => setIdentity((current) => ({ ...current, name }))}
            showName={form.visibility === 'private'}
            testID="create-room-identity"
            title={t('quizRooms.identity.title')}
            visible={sheet === 'identity'}
          />
          {sheet === 'categories' || sheet === 'difficulty' ? (
            <RoomOptionsSheet
              categories={categories}
              minMembers={2}
              onClose={() => setSheet(null)}
              onDone={(next) => {
                setSheet(null);
                setForm((current) => ({ ...current, categories: next.categories, difficulty: next.difficulty }));
              }}
              page={sheet}
              testID="create-room-pick"
              value={form}
            />
          ) : null}
          <SwitchRoomDialog {...entry.switchDialog} testID="create-room-switch" />
        </>
      }
      testID="create-room"
    >
      <RoomOptionsForm
        categoriesValue={categoriesValue}
        difficultyValue={t(`quizRooms.difficulty.${form.difficulty}`)}
        minMembers={2}
        onChange={(patch) => setForm((current) => ({ ...current, ...patch }))}
        onPickCategories={categories.length === 0 ? undefined : () => setSheet('categories')}
        onPickDifficulty={() => setSheet('difficulty')}
        showVisibility
        testID="create-room-options"
        value={form}
      />
    </RoomPage>
  );
}
