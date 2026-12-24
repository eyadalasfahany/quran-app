import { useTranslation } from 'react-i18next';

import { SegmentedControl, UiText, V2Card } from '@/shared/ui';

import { FITR_RULES, type FitrFood } from '../data/fitr';
import type { Madhhab } from '../data/types';

import { ZakatCardHeader } from './ZakatCardHeader';

const FOOD = { ios: 'bag', android: 'grain' } as const;

/**
 * What the household gives. Only Hanafi offers the choice (wheat is half a sa'); the other madhhabs give a full sa' of
 * their staple, so the card shows the note only.
 */
export function ZakatFitrFoodCard({
  madhhab,
  food,
  onChange,
}: {
  madhhab: Madhhab;
  food: FitrFood;
  onChange: (food: FitrFood) => void;
}) {
  const { t } = useTranslation();
  const noteKey = madhhab === 'hanafi' ? (food === 'wheat' ? 'hanafiWheat' : 'hanafiOther') : madhhab;

  return (
    <V2Card style={{ gap: 12 }} testID="zakat-fitr-food">
      <ZakatCardHeader icon={FOOD} title={t('zakatFitr.food.title')} total={null} />
      {FITR_RULES[madhhab].hasFoodChoice ? (
        <SegmentedControl
          label={t('zakatFitr.food.title')}
          onChange={onChange}
          options={[
            { key: 'wheat' as const, label: t('zakatFitr.food.wheat') },
            { key: 'other' as const, label: t('zakatFitr.food.other') },
          ]}
          testID="zakat-fitr-food-choice"
          value={food}
        />
      ) : null}
      <UiText tone="muted" variant="caption">
        {t(`zakatFitr.food.note.${noteKey}` as never)}
      </UiText>
    </V2Card>
  );
}
