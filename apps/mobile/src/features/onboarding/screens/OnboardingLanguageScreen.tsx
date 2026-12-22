import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, useWindowDimensions, View } from 'react-native';

import { setLocale, type Locale } from '@/core/i18n';
import { ContentColumn } from '@/core/layout';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { isShortWindowHeight } from '@/core/layout/window-class';
import { useTheme } from '@/core/theme';
import { OnboardingFooter } from '@/features/onboarding/components/OnboardingFooter';
import { OnboardingHero } from '@/features/onboarding/components/OnboardingHero';
import { suggestLocale } from '@/features/onboarding/suggest-locale';
import { OnboardingRadioCard, Screen, UiText } from '@/shared/ui';

export function OnboardingLanguageScreen({ testID = 'onboarding-language' }: { testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [locale, setLocalLocale] = useState<Locale>(() => suggestLocale());
  // A landscape phone has no room for the hero: it is decorative, so it is dropped. The title and taglines stay, in ink.
  const short = isShortWindowHeight(useWindowDimensions().height);

  const tagline = t('onboarding.language.tagline');
  const taglineEn = t('onboarding.language.taglineEn');

  const continueNext = () => {
    setLocale(locale);
    router.push('/(onboarding)/script');
  };

  // On the hero the title and taglines are light on the Home day gradient; without it they are the page's ink.
  const titleStyle = short ? undefined : { color: theme.colors.heroAccent, fontSize: 56, lineHeight: 64 };
  const taglineStyle = short ? undefined : { color: theme.colors.heroInk, opacity: 0.85 };
  const englishStyle = short ? undefined : { color: theme.colors.heroInk, opacity: 0.6 };
  const intro = (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <UiText align="center" style={titleStyle} variant="displayLg" weight={700}>
        {t('onboarding.language.title')}
      </UiText>
      <UiText align="center" style={taglineStyle} tone={short ? 'muted' : 'ink'} variant="body">
        {tagline}
      </UiText>
      {/* The second line is the English gloss under the Arabic tagline; in English it would repeat the first. */}
      {taglineEn !== tagline ? (
        <UiText align="center" style={englishStyle} tone={short ? 'muted' : 'ink'} variant="caption">
          {taglineEn}
        </UiText>
      ) : null}
    </View>
  );

  return (
    <Screen testID={testID}>
      {/* The column caps the content at 720 on wide windows (spec §4). Its gutter is 0: the phone layout keeps its own padding. */}
      <ContentColumn gutter={0} testID={`${testID}-column`}>
        <ScrollView
          {...HIDDEN_SCROLL_INDICATORS}
          contentContainerStyle={{ paddingBottom: theme.space[4] }}
          style={{ flex: 1 }}
          testID={`${testID}-scroll`}
        >
          {short ? (
            <View style={{ marginTop: theme.space[6], paddingHorizontal: theme.space[6] }}>{intro}</View>
          ) : (
            <OnboardingHero>{intro}</OnboardingHero>
          )}
          <View
            style={{
              gap: theme.space[2],
              marginTop: short ? theme.space[4] : -theme.space[8],
              paddingHorizontal: theme.space[5],
            }}
          >
            <UiText variant="displaySm">{t('onboarding.language.groupLabel')}</UiText>
            <View
              accessibilityLabel={t('onboarding.language.groupLabel')}
              accessibilityRole="radiogroup"
              style={{ gap: theme.space[2] }}
            >
              <OnboardingRadioCard
                detail={t('onboarding.language.arabicDetail')}
                onPress={() => setLocalLocale('ar')}
                selected={locale === 'ar'}
                testID="onboarding-locale-ar"
                title={t('onboarding.language.arabic')}
              />
              <OnboardingRadioCard
                detail={t('onboarding.language.englishDetail')}
                onPress={() => setLocalLocale('en')}
                selected={locale === 'en'}
                testID="onboarding-locale-en"
                title={t('onboarding.language.english')}
              />
            </View>
          </View>
        </ScrollView>
        <OnboardingFooter
          continueLabel={t('onboarding.continue')}
          onContinue={continueNext}
          step={1}
          stepLabel={t('onboarding.stepOf', { step: 1, total: 3 })}
        />
      </ContentColumn>
    </Screen>
  );
}
