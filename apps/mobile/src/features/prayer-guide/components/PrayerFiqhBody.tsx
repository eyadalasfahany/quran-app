import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { UiText } from '@/shared/ui';

import { parseFiqhBody } from '../data/fiqhBody';

const BADGE = 24;

/**
 * A fiqh item's body as paragraphs, numbered rows and gold example blocks (frames PrayerGuideFiqhTopic and
 * PrayerGuideFiqhTopicCases). The text is shown as stored; only the «١.» markers move into the number badge.
 */
export function PrayerFiqhBody({ body, testID = 'prayer-fiqh-body' }: { body: string; testID?: string }) {
  const theme = useTheme();

  return (
    <View style={{ gap: theme.space[2] }} testID={testID}>
      {parseFiqhBody(body).map((block, index) => {
        if (block.kind === 'list') {
          return (
            <View key={index} style={{ gap: 10 }} testID={`${testID}-list-${index}`}>
              {block.items.map((entry) => (
                <View
                  accessibilityLabel={`${entry.number}. ${entry.text}`}
                  accessible
                  key={entry.number}
                  style={{ alignItems: 'flex-start', flexDirection: 'row', gap: 10 }}
                >
                  <View
                    style={{
                      alignItems: 'center',
                      backgroundColor: theme.colors.tileGreen,
                      borderRadius: BADGE / 2,
                      height: BADGE,
                      justifyContent: 'center',
                      marginTop: 1,
                      width: BADGE,
                    }}
                  >
                    <UiText style={{ color: theme.colors.tileGreenInk, fontSize: 13 }} variant="caption" weight={600}>
                      {entry.number}
                    </UiText>
                  </View>
                  <UiText style={{ flex: 1, fontSize: 16, lineHeight: 26 }} variant="body">
                    {entry.text}
                  </UiText>
                </View>
              ))}
            </View>
          );
        }
        if (block.kind === 'example') {
          return (
            <View
              key={index}
              style={{
                backgroundColor: theme.colors.tileGold,
                borderRadius: theme.radius.md,
                paddingHorizontal: theme.space[3],
                paddingVertical: 10,
              }}
              testID={`${testID}-example-${index}`}
            >
              <UiText style={{ fontSize: 15, lineHeight: 24 }} variant="body">
                <UiText style={{ fontSize: 15, lineHeight: 24 }} tone="goldInk" variant="body" weight={600}>
                  {block.label}
                </UiText>{' '}
                {block.text}
              </UiText>
            </View>
          );
        }
        return (
          <UiText key={index} style={{ fontSize: 16, lineHeight: 26 }} variant="body">
            {block.text}
          </UiText>
        );
      })}
    </View>
  );
}
