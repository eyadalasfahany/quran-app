import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { SegmentedControl, ToggleRow, UiText, V2GroupTitle, V2ListGroup, V2ListRow } from '@/shared/ui';

import { MuhasabaChoiceCard } from '../components/MuhasabaChoiceCard';
import { MuhasabaPage } from '../components/MuhasabaPage';
import { MuhasabaReminders } from '../components/MuhasabaReminders';
import { MUHASABA_CHOICES } from '../data/items';
import { isExcused, setExcuse, setItemsOn, tableItems } from '../data/settings';
import { useMuhasabaSettings } from '../hooks/useMuhasabaSettings';
import { useMuhasabaToday } from '../hooks/useMuhasabaToday';
import { MUHASABA_ICON } from '../art';
import { AMGAD_SAMIR_URL } from '../routes';

/**
 * «ما أحاسب نفسي عليه» (frame «MuhasabaSetup»): his men's or women's table, the days of excuse, the deeds to leave out,
 * the Home row, the reminders, what is ticked automatically, and the source.
 */
export function MuhasabaSetupScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const today = useMuhasabaToday();
  const { settings, update } = useMuhasabaSettings();
  const items = tableItems(settings.table);

  return (
    <MuhasabaPage testID="muhasaba-setup-screen" title={t('muhasaba.setup.title')}>
      <V2GroupTitle title={t('muhasaba.setup.table')} tone="gold" />
      <SegmentedControl
        label={t('muhasaba.setup.table')}
        onChange={(table) => update({ ...settings, table })}
        options={[
          { key: 'men' as const, label: t('muhasaba.setup.men') },
          { key: 'women' as const, label: t('muhasaba.setup.women') },
        ]}
        testID="muhasaba-setup-table"
        value={settings.table}
      />
      {settings.table === 'women' ? (
        <V2ListGroup>
          <ToggleRow
            onValueChange={(on) => update(setExcuse(settings, on, today))}
            subtitle={t('muhasaba.setup.excuseHint')}
            testID="muhasaba-setup-excuse"
            title={t('muhasaba.setup.excuse')}
            value={isExcused(settings, today)}
          />
        </V2ListGroup>
      ) : null}
      <V2GroupTitle title={t('muhasaba.setup.sections')} tone="gold" />
      <View style={{ gap: theme.space[3] }}>
        {MUHASABA_CHOICES.map((choice) => (
          <MuhasabaChoiceCard
            choice={choice}
            items={items.filter((item) => item.choice === choice)}
            key={choice}
            off={settings.off}
            onChange={(keys, on) => update(setItemsOn(settings, keys, on))}
            table={settings.table}
          />
        ))}
      </View>
      <V2ListGroup>
        <ToggleRow
          onValueChange={(home) => update({ ...settings, home })}
          subtitle={t('muhasaba.setup.homeHint')}
          testID="muhasaba-setup-home"
          title={t('muhasaba.setup.home')}
          value={settings.home}
        />
      </V2ListGroup>
      <V2GroupTitle title={t('muhasaba.setup.reminders')} tone="gold" />
      <MuhasabaReminders />
      <V2GroupTitle title={t('muhasaba.setup.autoTitle')} tone="gold" />
      <UiText style={{ paddingHorizontal: 4 }} tone="muted" variant="caption">
        {t('muhasaba.setup.autoBody')}
      </UiText>
      <V2GroupTitle title={t('muhasaba.setup.source')} tone="gold" />
      <V2ListGroup>
        <V2ListRow
          icon={MUHASABA_ICON}
          onPress={() => {
            void Linking.openURL(AMGAD_SAMIR_URL);
          }}
          subtitle={t('muhasaba.sources.amgadsamir.subtitle')}
          testID="muhasaba-setup-source"
          title={t('muhasaba.sources.amgadsamir.title')}
          tone="gold"
        />
      </V2ListGroup>
      <UiText style={{ paddingHorizontal: 4 }} tone="muted" variant="caption">
        {t('muhasaba.setup.privacy')}
      </UiText>
    </MuhasabaPage>
  );
}
