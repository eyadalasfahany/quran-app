import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { megabytes } from '@/core/format/megabytes';
import { formatNumber } from '@/core/i18n/numbers';
import { useLocale } from '@/core/i18n/useLocale';
import { useTheme } from '@/core/theme';
import { tafsirDisplayName } from '@/features/reader/panels/panel-text';
import { UiText, useContrastColors } from '@/shared/ui';

type Props = {
  resourceId: number;
  nameAr: string | null;
  name?: string | null;
  languageCode?: string | null;
  packSizeBytes: number;
  showDivider?: boolean;
  testID?: string;
};

export function TafsirStorageRow({ resourceId, nameAr, name = null, languageCode = null, packSizeBytes, showDivider = false, testID }: Props) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const colors = useContrastColors();
  // The reader's naming: the locale's name, then the other language's, then «تفسير ٥٩», never a bare id.
  const title = tafsirDisplayName({ languageCode, name, nameAr }, locale, t('reader.tafsir.fallbackName', { id: resourceId }));

  return (
    <View
      style={[
        {
          alignItems: 'center',
          flexDirection: 'row',
          gap: theme.space[3],
          minHeight: theme.size.downloadRowMinHeight,
          paddingHorizontal: theme.size.downloadRowInset,
        },
        showDivider ? { borderBottomColor: colors.cardStroke, borderBottomWidth: theme.stroke.hairline } : null,
      ]}
      testID={testID}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <UiText variant="headline">{title}</UiText>
        <UiText tone="muted" variant="label" weight={400}>
          {t('downloads.megabytes', { value: formatNumber(megabytes(packSizeBytes), locale) })}
        </UiText>
      </View>
    </View>
  );
}
