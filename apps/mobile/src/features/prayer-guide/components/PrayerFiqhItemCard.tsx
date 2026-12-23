import { View } from 'react-native';

import { useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { QuranText, UiText, useContrastColors } from '@/shared/ui';

import type { PrayerFiqhItem, PrayerFiqhReference } from '../data/prayerFiqhRepository';

import { PrayerFiqhBody } from './PrayerFiqhBody';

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

/**
 * One fiqh item (frames PrayerGuideFiqhTopic and PrayerGuideFiqhTopicCases):
 * - an untitled note with nothing under it is plain body text, no card;
 * - a ruling is a card with a brand bar on the start edge; any other top-level item is a plain card;
 * - a child (case or example) sits inside its parent under a hairline, indented by a thin start-edge line.
 * A body that only repeats the title is not shown twice.
 */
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

  const showBody = item.title === null || item.body.trim() !== item.title.trim();
  const plain = !nested && item.title === null && item.kind === 'note' && item.children.length === 0 && item.references.length === 0;

  const content = (
    <>
      {item.title === null ? null : (
        <UiText
          accessibilityRole="header"
          style={nested ? { fontSize: 15, lineHeight: 22 } : { fontSize: 17, lineHeight: 24 }}
          tone={nested ? 'brand' : 'ink'}
          variant="subhead"
          weight={600}
        >
          {item.title}
        </UiText>
      )}
      {showBody ? <PrayerFiqhBody body={item.body} testID={`${testID}-body`} /> : null}
      <ReferenceLines references={item.references} testID={`${testID}-references`} />
      {item.children.map((child) => (
        <PrayerFiqhItemCard item={child} key={child.slug} nested testID={`${testID}-${child.slug}`} />
      ))}
    </>
  );

  if (plain) {
    return (
      <View style={{ paddingHorizontal: theme.space[1] }} testID={testID}>
        {content}
      </View>
    );
  }

  if (nested) {
    return (
      <View
        style={{ borderTopColor: colors.line, borderTopWidth: theme.stroke.hairline, paddingTop: theme.space[3] }}
        testID={testID}
      >
        <View
          style={{
            borderStartColor: theme.colors.tileGreen,
            borderStartWidth: 2,
            gap: theme.space[2],
            paddingStart: theme.space[3],
          }}
        >
          {content}
        </View>
      </View>
    );
  }

  const rule = item.kind === 'rule';

  return (
    <View
      style={{
        backgroundColor: theme.colors.surfaceRaised,
        borderColor: colors.line,
        borderRadius: theme.radius.tile,
        borderWidth: theme.stroke.hairline,
        ...(rule ? { borderStartColor: theme.colors.brand, borderStartWidth: 3 } : null),
        gap: theme.space[3],
        paddingHorizontal: theme.space[4],
        paddingVertical: 14,
      }}
      testID={testID}
    >
      {content}
    </View>
  );
}
