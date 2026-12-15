import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/core/theme';
import { UiText, useContrastColors, V2GroupTitle } from '@/shared/ui';

import { TafsirStorageRow } from './TafsirStorageRow';

type Props = {
  tafsirs: { resourceId: number; nameAr: string | null; name?: string | null; languageCode?: string | null; packSizeBytes: number }[];
  testID?: string;
};

export function MushafsTextSection({ tafsirs, testID }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const colors = useContrastColors();
  const sectionInset = theme.space[1] + 2;

  return (
    <View style={{ gap: sectionInset }} testID={testID}>
      <V2GroupTitle title={t('downloads.screen.texts')} tone="green" />
      <View
        style={{
          backgroundColor: theme.colors.surfaceRaised,
          borderColor: colors.cardStroke,
          borderRadius: theme.radius.hero,
          borderWidth: theme.stroke.hairline,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            alignItems: 'center',
            borderBottomColor: colors.cardStroke,
            borderBottomWidth: theme.stroke.hairline,
            flexDirection: 'row',
            gap: theme.space[3],
            minHeight: theme.size.downloadRowMinHeight,
            paddingHorizontal: theme.size.downloadRowInset,
          }}
          testID={testID ? `${testID}-hafs` : undefined}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <UiText variant="headline">{t('downloads.screen.hafsLabel')}</UiText>
            <UiText tone="muted" variant="label" weight={400}>
              {t('downloads.screen.hafsSubtitle')}
            </UiText>
          </View>
        </View>
        {tafsirs.map((row, index) => (
          <TafsirStorageRow
            key={row.resourceId}
            languageCode={row.languageCode}
            name={row.name}
            nameAr={row.nameAr}
            packSizeBytes={row.packSizeBytes}
            resourceId={row.resourceId}
            showDivider={index < tafsirs.length - 1}
            testID={testID ? `${testID}-tafsir-${row.resourceId}` : undefined}
          />
        ))}
      </View>
    </View>
  );
}
