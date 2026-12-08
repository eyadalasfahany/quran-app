// The content of the source sheet (frame FiqhSourceFilter, ADR 0114): the title row, the search field, the intro, one row
// per madhhab and one for the fatwas. A row opens its books (or fatwa authors) under it. It edits a draft; the sheet saves it.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { SheetScrollView } from '@/features/reader/components/SheetScrollView';
import { useSheet } from '@/features/reader/components/sheet-context';
import { useSheetBottomPadding } from '@/features/seerah/components/SeerahSheet';
import { SearchField, UiText } from '@/shared/ui';

import { type FiqhBranch, type FiqhSourceList } from '../api/fiqh-api';
import {
  countIncluded,
  isBranchOn,
  matchesQuery,
  selectionOf,
  toggleAuthor,
  toggleBook,
  toggleBranch,
  draftOf,
  type SourceDraft,
} from '../utils/sourceSelection';

import { FiqhSourceBranchRow } from './FiqhSourceBranchRow';
import { FiqhSourceOptionRow } from './FiqhSourceOptionRow';
import { FiqhSourceSheetHeader } from './FiqhSourceSheetHeader';

const MADHHABS: FiqhBranch[] = ['hanafi', 'maliki', 'shafii', 'hanbali'];

export function FiqhSourceSheetBody({
  draft,
  onChange,
  list,
  onFinish,
  testID,
}: {
  draft: SourceDraft;
  onChange: (next: SourceDraft) => void;
  /** The source list, or null when it could not be read: the rows then show no book lists. */
  list: FiqhSourceList | null;
  /** Ends the sheet when the sheet is not in a card (the normal case has one, and «تم» slides it away). */
  onFinish: () => void;
  testID: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const sheet = useSheet();
  const bottom = useSheetBottomPadding();
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<FiqhBranch[]>([]);

  const everything = selectionOf(draft) === null;
  const lockedBranch = draft.branches.length === 1 ? draft.branches[0] : undefined;

  const finish = () => {
    if (sheet) {
      sheet.close();
    } else {
      onFinish();
    }
  };

  /** The names a branch lists: its books, or the fatwa authors. Null when the list could not be read. */
  function namesOf(branch: FiqhBranch): string[] | null {
    const entry = list?.branches.find((item) => item.branch === branch);
    if (entry === undefined) {
      return null;
    }
    return branch === 'fatwas' ? entry.authors : entry.books;
  }

  function excludedOf(branch: FiqhBranch): string[] {
    return branch === 'fatwas' ? draft.excludedAuthors : draft.excludedBooks;
  }

  function visibleNames(branch: FiqhBranch): string[] {
    return (namesOf(branch) ?? []).filter((name) => matchesQuery(name, query));
  }

  function subtitleOf(branch: FiqhBranch, on: boolean): string | undefined {
    if (!on) {
      return t('fiqh.sources.sheet.notSearched');
    }
    const names = namesOf(branch);
    if (names === null) {
      return undefined;
    }
    const selected = countIncluded(names, excludedOf(branch));
    const counts = { selected: formatNumber(selected, locale), total: formatNumber(names.length, locale) };
    if (branch === 'fatwas') {
      return excludedOf(branch).length === 0 ? t('fiqh.sources.sheet.allAuthors') : t('fiqh.sources.sheet.authorsOf', counts);
    }
    return t('fiqh.sources.sheet.booksOf', counts);
  }

  function renderBranch(branch: FiqhBranch) {
    const on = isBranchOn(draft, branch);
    const names = namesOf(branch);
    const hasNames = names !== null && names.length > 0;
    const isOpen = on && (query.trim() !== '' || expanded.includes(branch));
    const excluded = excludedOf(branch);
    const title = t(`fiqh.branch.${branch}`);
    return (
      <FiqhSourceBranchRow
        expanded={isOpen}
        key={branch}
        locked={lockedBranch === branch}
        lockedHint={t('fiqh.sources.sheet.lastOn')}
        on={on}
        onToggle={() => onChange(toggleBranch(draft, branch))}
        onTogglePick={() => setExpanded((previous) => (previous.includes(branch) ? previous.filter((item) => item !== branch) : [...previous, branch]))}
        pickLabel={on && hasNames ? t(branch === 'fatwas' ? 'fiqh.sources.sheet.pickAuthors' : 'fiqh.sources.sheet.pickBooks') : undefined}
        subtitle={subtitleOf(branch, on)}
        testID={`${testID}-${branch}`}
        title={title}
      >
        {isOpen
          ? visibleNames(branch).map((name, index) => (
              <FiqhSourceOptionRow
                checked={!excluded.includes(name)}
                key={`${index}-${name}`}
                label={name}
                onToggle={() => onChange(branch === 'fatwas' ? toggleAuthor(draft, name) : toggleBook(draft, name))}
                testID={`${testID}-${branch}-option-${index}`}
              />
            ))
          : null}
      </FiqhSourceBranchRow>
    );
  }

  const searching = query.trim() !== '';
  const noMatch = searching && list !== null && [...MADHHABS, 'fatwas' as const].every((branch) => visibleNames(branch).length === 0);

  return (
    <View style={{ flex: 1, gap: theme.space[3], paddingHorizontal: theme.space[5], paddingTop: theme.space[2] }}>
      <FiqhSourceSheetHeader
        doneLabel={t('fiqh.sources.sheet.done')}
        onDone={finish}
        onReset={() => onChange(draftOf(null))}
        resetDisabled={everything}
        resetLabel={t('fiqh.sources.sheet.reset')}
        testID={`${testID}-header`}
        title={t('fiqh.sources.sheet.title')}
      />
      <SearchField
        onChangeText={setQuery}
        onSubmit={() => undefined}
        placeholder={t('fiqh.sources.sheet.searchPlaceholder')}
        testID={`${testID}-search`}
        value={query}
      />
      <SheetScrollView contentContainerStyle={{ gap: theme.space[3], paddingBottom: bottom }} testID={`${testID}-scroll`}>
        <UiText style={{ lineHeight: 18 }} tone="muted" variant="caption" weight={400}>
          {t('fiqh.sources.sheet.intro')}
        </UiText>
        <UiText accessibilityRole="header" variant="subhead" weight={700}>
          {t('fiqh.sources.sheet.madhhabs')}
        </UiText>
        {MADHHABS.map((branch) => renderBranch(branch))}
        <UiText accessibilityRole="header" variant="subhead" weight={700}>
          {t('fiqh.sources.sheet.fatwas')}
        </UiText>
        {renderBranch('fatwas')}
        {noMatch ? (
          <UiText style={{ lineHeight: 20 }} tone="muted" variant="subhead" weight={400}>
            {t('fiqh.sources.sheet.noMatch')}
          </UiText>
        ) : null}
      </SheetScrollView>
    </View>
  );
}
