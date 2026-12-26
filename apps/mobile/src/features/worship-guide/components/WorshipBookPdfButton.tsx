import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';

import { V2PillButton } from '@/shared/ui';

/**
 * The booklet's original PDF, as a brand pill that opens the file in the device's viewer (ADR 0158). A failed open is
 * caught: the pill does nothing, and the rest of the screen still works.
 */
export function WorshipBookPdfButton({ url, testID = 'worship-book-pdf' }: { url: string; testID?: string }) {
  const { t } = useTranslation();
  const open = () => {
    Linking.openURL(url).catch(() => undefined);
  };

  return (
    <V2PillButton
      accessibilityRole="link"
      chevron={false}
      fullWidth
      label={t('worshipGuide.books.openPdf')}
      onPress={open}
      testID={testID}
    />
  );
}
