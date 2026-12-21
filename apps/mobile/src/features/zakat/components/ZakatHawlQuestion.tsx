import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { SegmentedControl, UiText, V2Card } from '@/shared/ui';

import { HAWL_NOTE_MADHHABS } from '../data/madhhab-view';
import type { Madhhab } from '../data/types';

type Answer = 'yes' | 'no';

/** "Has a full Hijri year passed?" (yes / no or not sure). Nothing is chosen at first. */
export function ZakatHawlQuestion({
  madhhab,
  value,
  onChange,
}: {
  madhhab: Madhhab;
  value: boolean | null;
  onChange: (complete: boolean) => void;
}) {
  const { t } = useTranslation();
  const answer: Answer | null = value === null ? null : value ? 'yes' : 'no';
  const hasNotes = HAWL_NOTE_MADHHABS.includes(madhhab);

  return (
    <V2Card style={{ gap: 12 }} testID="zakat-hawl">
      <UiText variant="subhead" weight={600}>
        {t('zakat.hawl.title')}
      </UiText>
      <UiText variant="body" weight={500}>
        {t(`zakat.hawl.question.${madhhab}` as never)}
      </UiText>
      {hasNotes ? (
        <View style={{ gap: 6 }}>
          <UiText tone="muted" variant="caption">{t(`zakat.hawl.note.${madhhab}.a` as never)}</UiText>
          <UiText tone="muted" variant="caption">{t(`zakat.hawl.note.${madhhab}.b` as never)}</UiText>
        </View>
      ) : null}
      <SegmentedControl
        label={t('zakat.hawl.title')}
        onChange={(key) => onChange(key === 'yes')}
        options={[
          { key: 'yes' as const, label: t('zakat.hawl.yes') },
          { key: 'no' as const, label: t('zakat.hawl.no') },
        ]}
        testID="zakat-hawl-answer"
        value={answer}
      />
    </V2Card>
  );
}
