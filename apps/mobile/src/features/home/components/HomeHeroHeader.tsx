import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Icon, UiText, type IconName } from '@/shared/ui';

import { HomeGlass } from './HomeGlass';

const SEARCH_ICON: IconName = { ios: 'magnifyingglass', android: 'search' };

/**
 * Hero header section (frame «HomeV2»): greeting, optional place line, and the glass search control.
 */
export function HomeHeroHeader({
  greeting,
  placeLine,
  onSearch,
  testID = 'home-hero-header',
}: {
  greeting: string;
  placeLine?: string;
  onSearch: () => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { colors } = theme;

  return (
    <View pointerEvents="box-none" style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }} testID={testID}>
      <View pointerEvents="none" style={{ flex: 1, gap: 2, minWidth: 0 }}>
        <UiText
          accessibilityRole="header"
          style={{ color: colors.heroInk, fontSize: 30, lineHeight: 40 }}
          testID={`${testID}-greeting`}
          variant="displayLg"
        >
          {greeting}
        </UiText>
        {placeLine ? (
          <UiText style={{ color: colors.heroInk, opacity: 0.7 }} testID={`${testID}-place`} variant="caption">
            {placeLine}
          </UiText>
        ) : null}
      </View>
      <Pressable
        accessibilityLabel={t('ui.search')}
        accessibilityRole="button"
        onPress={onSearch}
        style={({ pressed }) => [pressed ? { opacity: theme.opacity.pressed } : null]}
        testID="home-search"
      >
        <HomeGlass radius={22} size={theme.size.touchTarget}>
          <Icon color={colors.heroInk} name={SEARCH_ICON} size={theme.size.icon} />
        </HomeGlass>
      </Pressable>
    </View>
  );
}
