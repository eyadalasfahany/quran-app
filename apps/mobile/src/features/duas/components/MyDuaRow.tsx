import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { IconButton } from '@/shared/ui';
import { AzkarItemCard } from '@/features/azkar/components/AzkarItemCard';
import { useAzkarReminder } from '@/features/azkar/reminders/hooks';

import { useMyDuaCaption } from '../data/use-my-dua-caption';
import type { MyDua } from '../data/my-duas-repository';
import { duasHref } from '../routes';

const BELL = { ios: 'bell', android: 'notifications' } as const;

/**
 * One row on «أدعيتي» (screens/, #MyDuas): the arch number badge, the dua's text, a one-line caption (title, «من كتابتك», and
 * the reminder time when one is set) and the reminder bell. A card of the shared `AzkarItemCard` (ADR 0149 part 2), so the
 * text is the dua's body and the bell is its action.
 */
export function MyDuaRow({
  dua,
  index,
  onBellPress,
  testID = 'my-dua-row',
}: {
  dua: MyDua;
  index: number;
  onBellPress: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const reminder = useAzkarReminder('my_dua', dua.id);
  const reminderSet = reminder?.enabled === true;
  const caption = useMyDuaCaption(dua.id, dua.title);
  const label = t('common.a11yTriple', { label: dua.body, title: caption, detail: t('duas.mine.open') });

  return (
    <AzkarItemCard
      action={
        <IconButton
          hint={reminderSet ? t('duas.mine.reminderOnHint') : undefined}
          icon={BELL}
          label={t('duas.mine.reminder')}
          onPress={onBellPress}
          testID={`${testID}-bell`}
          tone={reminderSet ? 'brand' : 'muted'}
          variant="raised"
        />
      }
      category={caption}
      label={label}
      number={index + 1}
      onPress={() => router.push(duasHref.mineDetail(dua.id))}
      preview={dua.body}
      requiredCount={null}
      testID={testID}
    />
  );
}
