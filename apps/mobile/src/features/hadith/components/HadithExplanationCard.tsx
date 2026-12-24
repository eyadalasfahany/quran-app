import { useTranslation } from 'react-i18next';
import { Text, View, type TextStyle } from 'react-native';

import { uiFontFamilies, useTheme } from '@/core/theme';
import { arabicJustifiedText, arabicTextDirection, UiText, V2Card } from '@/shared/ui';

/** One source's explanation of a hadith, as the data step maps it. Text is shown as given, never trimmed or edited. */
export type HadithExplanationView = {
  sourceName: string;
  explanation: string;
  benefits?: string[] | null;
  wordMeanings?: { word: string; meaning: string }[] | null;
  intro?: string | null;
};

type HadithExplanationCardProps = HadithExplanationView & { testID?: string };

// Frame HadithReaderV2 (ADR 0149): the body is 17 over 32 in the UI face; the heading is Amiri 20 in gold ink.
const BODY_LINE_HEIGHT = 32;
const HEADING_SIZE = 20;
const HEADING_LINE_HEIGHT = 30;

// Explanation text is not hadith text: the UI font, RTL, justified, even in the English UI.
const explanationText: TextStyle = { ...arabicJustifiedText, lineHeight: BODY_LINE_HEIGHT };
const listText: TextStyle = { ...arabicTextDirection, lineHeight: BODY_LINE_HEIGHT };

/** The explanation of one hadith from one source: the card under the hadith card (the explanation frames). */
export function HadithExplanationCard({
  sourceName,
  explanation,
  benefits,
  wordMeanings,
  intro,
  testID = 'hadith-explanation-card',
}: HadithExplanationCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const hasBenefits = (benefits?.length ?? 0) > 0;
  const hasWordMeanings = (wordMeanings?.length ?? 0) > 0;

  return (
    <V2Card style={{ gap: theme.size.blockGap, padding: theme.space[5] }} testID={testID}>
      <View style={{ gap: 2 }}>
        <UiText
          accessibilityRole="header"
          style={{ fontSize: HEADING_SIZE, lineHeight: HEADING_LINE_HEIGHT }}
          testID={`${testID}-title`}
          tone="goldInk"
          variant="displaySm"
        >
          {t('hadith.explanation.title')}
        </UiText>
        <UiText testID={`${testID}-source`} tone="muted" variant="label" weight={400}>
          {sourceName}
        </UiText>
      </View>
      {intro ? (
        <UiText accessibilityLanguage="ar" style={explanationText} testID={`${testID}-intro`} variant="body">
          {intro}
        </UiText>
      ) : null}
      <UiText accessibilityLanguage="ar" style={explanationText} testID={`${testID}-body`} variant="body">
        {explanation}
      </UiText>
      {hasBenefits ? (
        <View style={{ gap: 6 }} testID={`${testID}-benefits`}>
          <UiText accessibilityRole="header" variant="subhead" weight={600}>
            {t('hadith.explanation.benefits')}
          </UiText>
          <View accessibilityRole="list" style={{ gap: 6 }}>
            {benefits?.map((benefit, index) => (
              <View key={index} style={{ flexDirection: 'row', gap: 8 }} testID={`${testID}-benefit-${index}`}>
                <UiText accessible={false} importantForAccessibility="no" variant="body">
                  {'•'}
                </UiText>
                <UiText accessibilityLanguage="ar" style={[listText, { flex: 1 }]} variant="body">
                  {benefit}
                </UiText>
              </View>
            ))}
          </View>
        </View>
      ) : null}
      {hasWordMeanings ? (
        <View style={{ gap: 6 }} testID={`${testID}-words`}>
          <UiText accessibilityRole="header" variant="subhead" weight={600}>
            {t('hadith.explanation.wordMeanings')}
          </UiText>
          {wordMeanings?.map(({ word, meaning }, index) => (
            <UiText
              accessibilityLanguage="ar"
              key={index}
              style={listText}
              testID={`${testID}-word-${index}`}
              variant="body"
            >
              <Text style={{ fontFamily: uiFontFamilies[600] }}>{`${word}:`}</Text>
              {` ${meaning}`}
            </UiText>
          ))}
        </View>
      ) : null}
    </V2Card>
  );
}
