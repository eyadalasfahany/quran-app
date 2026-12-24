import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { IconButton, UiText, V2Card } from '@/shared/ui';

import { formatHadithNumber } from '../format';

import { HadithText } from './HadithText';

const COPY = { ios: 'doc.on.doc', android: 'content_copy' } as const;

/**
 * The reader's card (frame HadithReaderV2, ADR 0149): a top row with the gold «حديث رقم N» and the copy button, and the
 * text under it. Copy is drawn only when `onCopy` is given, and never for a placeholder, which has no text.
 */
export function HadithReaderCard({
  hadithNumber,
  text,
  chainEnd = null,
  unavailable = false,
  fontScale = 1,
  onCopy,
  testID = 'hadith-reader-card',
}: {
  hadithNumber: string;
  text: string;
  chainEnd?: number | null;
  /** A placeholder: no source has the text. The note replaces the text (ADR 0076). */
  unavailable?: boolean;
  fontScale?: number;
  onCopy?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const number = formatHadithNumber(hadithNumber, locale);

  return (
    <V2Card style={{ gap: theme.space[3], padding: theme.space[5] }} testID={testID}>
      <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
        <UiText tone="goldInk" testID={`${testID}-number`} variant="caption" weight={500}>
          {t('hadith.reader.numberLabel', { number })}
        </UiText>
        {onCopy !== undefined && !unavailable ? (
          <IconButton icon={COPY} label={t('hadith.reader.copy')} onPress={onCopy} testID={`${testID}-copy`} tone="muted" variant="plain" />
        ) : null}
      </View>
      {unavailable ? (
        <UiText tone="muted" testID={`${testID}-unavailable`} variant="body">
          {t('hadith.unavailable.title', { n: number })}
        </UiText>
      ) : (
        <HadithText chainEnd={chainEnd} fontScale={fontScale} testID={`${testID}-text`} text={text} variant="reader" />
      )}
    </V2Card>
  );
}
