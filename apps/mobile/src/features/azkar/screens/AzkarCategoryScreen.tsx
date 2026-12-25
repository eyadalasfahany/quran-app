import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatNumber, useLocale } from '@/core/i18n';
import { ContentColumn } from '@/core/layout';
import { HIDDEN_SCROLL_INDICATORS } from '@/core/layout/hide-scroll-indicators';
import { useClockValue } from '@/core/time/useClockValue';
import { useTheme } from '@/core/theme';
import { ConfirmDialog, Screen, SceneBand, V2PillButton } from '@/shared/ui';

import { AzkarCategoryHeader } from '../components/AzkarCategoryHeader';
import { AzkarItemCard } from '../components/AzkarItemCard';
import { AzkarStaggeredRow } from '../components/AzkarStaggeredRow';
import {
  buildCategoryCards,
  categoryProgress,
  scopeKeyForCategory,
  useAzkarCategory,
  useCategoryUnits,
  useQuranReferencesLabel,
  useScopeProgress,
} from '../data';
import { azkarPeriodKey } from '../data/azkar-period';
import { useCategoryCompletion } from '../data/use-category-completion';
import { completedUnitKeys } from '../reader-model';
import { azkarHref, goBackOr } from '../routes';

/**
 * One browse category (screens/, #AzkarCategory): its header with «١٢ من ٢٤», one card per dhikr, and the
 * pinned «ابدأ» / «تابع» button that opens the reader. A card opens the reader at its unit.
 */
export function AzkarCategoryScreen({ categoryId, testID = 'screen-azkar-category' }: { categoryId: string; testID?: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const insets = useSafeAreaInsets();
  const category = useAzkarCategory(categoryId);
  const units = useCategoryUnits(categoryId, locale);
  const period = useClockValue((now) => azkarPeriodKey(category?.progressPeriod ?? 'session', now));
  const scopeKey = scopeKeyForCategory(categoryId);
  const { data: rows } = useScopeProgress(scopeKey, period);

  const completed = useMemo(() => completedUnitKeys(rows), [rows]);
  const cards = useMemo(() => buildCategoryCards(units, completed), [units, completed]);
  const quranReference = useQuranReferencesLabel(locale);
  const progress = categoryProgress(units, rows);
  const { allDone, toggleCard, markAll, clearAll } = useCategoryCompletion({ scopeKey, period, units, completed });
  const [clearOpen, setClearOpen] = useState(false);
  const progressText = t('azkar.reader.progress', {
    current: formatNumber(progress.done, locale),
    total: formatNumber(progress.total, locale),
  });
  const sourceLine = t('azkar.browse.sourceLine', {
    count: progress.total,
    number: formatNumber(progress.total, locale),
  });
  const title = t(`azkar.categories.${categoryId}` as never);
  const fraction = progress.total === 0 ? 0 : progress.done / progress.total;

  return (
    <Screen testID={testID}>
      <SceneBand />
      <ContentColumn gutter={theme.size.gutterHome}>
        <View style={{ flex: 1, gap: theme.space[5] }}>
          <AzkarCategoryHeader
            fraction={fraction}
            onBack={() => goBackOr(azkarHref.home)}
            onRemind={() => router.push(azkarHref.reminders({ category: categoryId }))}
            progressText={progressText}
            sourceLine={sourceLine}
            title={title}
          />
          <ScrollView {...HIDDEN_SCROLL_INDICATORS} contentContainerStyle={{ gap: theme.space[3], paddingBottom: theme.space[8] }}>
            {cards.map((card, index) => (
              <AzkarStaggeredRow index={index} key={card.entryKey} testID={`azkar-category-row-${index + 1}`}>
                <AzkarItemCard
                  done={card.done}
                  number={index + 1}
                  onPress={() => router.push(azkarHref.read(categoryId, card.unitKey))}
                  onToggleDone={() => toggleCard(card)}
                  preview={card.preview}
                  quranReference={quranReference(card.quranRefs)}
                  requiredCount={card.requiredCount}
                  testID={`azkar-category-card-${index + 1}`}
                />
              </AzkarStaggeredRow>
            ))}
          </ScrollView>
          <View style={{ gap: theme.space[2], paddingBottom: insets.bottom + theme.space[4] }}>
            <V2PillButton
              fullWidth
              label={progress.done > 0 ? t('azkar.browse.continue') : t('azkar.browse.start')}
              onPress={() => router.push(azkarHref.read(categoryId))}
              testID="azkar-category-start"
              tone={theme.name === 'dark' ? 'gold' : 'brand'}
            />
            {units.length > 0 ? (
              <V2PillButton
                chevron={false}
                fullWidth
                label={allDone ? t('azkar.browse.unmarkAll') : t('azkar.browse.markAll')}
                onPress={allDone ? () => setClearOpen(true) : markAll}
                testID="azkar-category-mark-all"
                tone="plain"
              />
            ) : null}
          </View>
        </View>
      </ContentColumn>
      <ConfirmDialog
        cancelLabel={t('common.cancel')}
        confirmLabel={t('azkar.browse.unmarkAll')}
        message={t('azkar.browse.unmarkAllBody')}
        onCancel={() => setClearOpen(false)}
        onConfirm={() => {
          setClearOpen(false);
          clearAll();
        }}
        testID="azkar-category-clear-dialog"
        title={t('azkar.browse.unmarkAllTitle')}
        visible={clearOpen}
      />
    </Screen>
  );
}
