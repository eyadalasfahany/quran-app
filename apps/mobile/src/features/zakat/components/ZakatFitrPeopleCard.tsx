import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useTheme } from '@/core/theme';
import { StepperRow, UiText, V2Card } from '@/shared/ui';

import { FITR_PEOPLE_MAX, FITR_PEOPLE_MIN } from '../data/fitr';
import type { Madhhab } from '../data/types';

import { ZakatCardHeader } from './ZakatCardHeader';

const PEOPLE = { ios: 'person.2', android: 'group' } as const;

/** The number of people the al-Fitr is given for (the user and whom they support, per madhhab). Not stored. */
export function ZakatFitrPeopleCard({
  madhhab,
  people,
  onChange,
}: {
  madhhab: Madhhab;
  people: number;
  onChange: (people: number) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <V2Card style={{ gap: 12 }} testID="zakat-fitr-people">
      <ZakatCardHeader icon={PEOPLE} title={t('zakatFitr.people.title')} total={null} />
      {/* The card's 16 pt padding is cancelled so the row's own inset lines the stepper up with the card's text. */}
      <View style={{ marginHorizontal: -theme.space[4] }}>
        <StepperRow
          decreaseLabel={t('zakatFitr.people.decrease')}
          increaseLabel={t('zakatFitr.people.increase')}
          label={t('zakatFitr.people.label')}
          max={FITR_PEOPLE_MAX}
          min={FITR_PEOPLE_MIN}
          onDecrease={() => onChange(people - 1)}
          onIncrease={() => onChange(people + 1)}
          testID="zakat-fitr-people-stepper"
          value={people}
        />
      </View>
      <UiText tone="muted" variant="caption">
        {t(`zakatFitr.people.note.${madhhab}` as never)}
      </UiText>
    </V2Card>
  );
}
