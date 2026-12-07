import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { QuranText, UiText, useContrastColors } from '@/shared/ui';

import type { PrayerFiqhItem, PrayerFiqhReference } from '../data/prayerFiqhRepository';

function ReferenceLines({ references, testID }: { references: readonly PrayerFiqhReference[]; testID: string }) {
  const theme = useTheme();
  const locale = useLocale();

  if (references.length === 0) {
    return null;
  }

  return (
    <View accessibilityElementsHidden={false} importantForAccessibility="yes" style={{ gap: theme.space[1] }} testID={testID}>
      {references.map((reference) => (
        <View key={`${reference.position}-${reference.label}`} style={{ gap: theme.space[1] }}>
          <UiText tone="muted" variant="caption">
            {reference.label}
          </UiText>
          {reference.quote === null ? null : locale === 'ar' ? (
            // The Arabic quote is a verse (Tanzil bytes): Quran text renders only in its Quran font.
            <QuranText align="start" testID={`${testID}-quran-${reference.position}`} variant="quranResult">
              {reference.quote}
            </QuranText>
          ) : (
            <UiText tone="muted" variant="caption">
              {reference.quote}
            </UiText>
          )}
        </View>
      ))}
    </View>
  );
}

export function PrayerFiqhItemCard({
  item,
  nested = false,
  testID = 'prayer-fiqh-item-card',
}: {
  item: PrayerFiqhItem;
  nested?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const colors = useContrastColors();

  return (
    <View
      accessibilityLabel={item.title ?? item.body}
      accessibilityRole="text"
      style={{
        backgroundColor: nested ? theme.colors.surface : theme.colors.surfaceRaised,
        borderColor: colors.line,
        borderRadius: theme.radius.lg,
        borderWidth: nested ? 0 : theme.stroke.hairline,
        gap: theme.space[2],
        marginStart: nested ? theme.space[4] : 0,
        padding: theme.space[4],
      }}
      testID={testID}
    >
      {item.title === null ? null : (
        <UiText variant="subhead" weight={600}>
          {item.title}
        </UiText>
      )}
      <UiText variant="body">{item.body}</UiText>
      <ReferenceLines references={item.references} testID={`${testID}-references`} />
      {item.children.map((child) => (
        <PrayerFiqhItemCard item={child} key={child.slug} nested testID={`${testID}-${child.slug}`} />
      ))}
    </View>
  );
}