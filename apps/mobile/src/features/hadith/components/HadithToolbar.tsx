import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { IconButton } from '@/shared/ui';

import { HadithBookmarkButton } from './HadithBookmarkButton';

const SHARE = { ios: 'square.and.arrow.up', android: 'share' } as const;
// The gap between the round buttons. No container: each button is its own circle in the header.
const BUTTON_GAP = 2;

/**
 * The reader's save and share, in that order, in the header's trailing group (ADR 0149). Copy is on the reader card, by
 * its number. Both are 44 pt round buttons with no container behind them.
 */
export function HadithToolbar({
  saved,
  onToggleSave,
  onShare,
  shareable = true,
  testID = 'hadith-toolbar',
}: {
  saved: boolean;
  onToggleSave: () => void;
  onShare: () => void;
  /** False for a placeholder: share is hidden, save stays (ADR 0076). */
  shareable?: boolean;
  testID?: string;
}) {
  const { t } = useTranslation();

  return (
    <View
      accessibilityLabel={t('hadith.reader.toolbar')}
      accessibilityRole="toolbar"
      style={{ alignItems: 'center', flexDirection: 'row', gap: BUTTON_GAP }}
      testID={testID}
    >
      <HadithBookmarkButton onToggle={onToggleSave} saved={saved} testID={`${testID}-save`} variant="raised" />
      {shareable ? (
        <IconButton icon={SHARE} label={t('hadith.reader.share')} onPress={onShare} testID={`${testID}-share`} variant="raised" />
      ) : null}
    </View>
  );
}
