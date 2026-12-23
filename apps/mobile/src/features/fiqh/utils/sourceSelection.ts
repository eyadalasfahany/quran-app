// The source filter's draft, as the sheet edits it (ADR 0114). A saved selection leaves things out; the draft lists the
// madhhabs that are on, and the books and fatwa authors that are off. Pure functions, so the sheet stays a view.
import { ALL_BRANCHES, isEverything, type FiqhBranch, type FiqhSourceSelection } from '../api/fiqh-api';

export type SourceDraft = {
  /** The branches that are on, in the order every answer lists them. */
  branches: FiqhBranch[];
  /** Books that are off. */
  excludedBooks: string[];
  /** Fatwa authors (muftis) that are off. */
  excludedAuthors: string[];
};

/** The draft of a saved selection. Null (every source) reads as everything on, nothing excluded. */
export function draftOf(sources: FiqhSourceSelection | null): SourceDraft {
  return {
    branches: sources?.branches === undefined ? [...ALL_BRANCHES] : ALL_BRANCHES.filter((branch) => sources.branches?.includes(branch)),
    excludedBooks: [...(sources?.excluded_books ?? [])],
    excludedAuthors: [...(sources?.excluded_authors ?? [])],
  };
}

/** The selection to save: null when it leaves nothing out, so every source is searched (and nothing is sent). */
export function selectionOf(draft: SourceDraft): FiqhSourceSelection | null {
  const selection: FiqhSourceSelection = {
    branches: ALL_BRANCHES.filter((branch) => draft.branches.includes(branch)),
    excluded_books: [...draft.excludedBooks],
    excluded_authors: [...draft.excludedAuthors],
  };
  return isEverything(selection) ? null : selection;
}

export function isBranchOn(draft: SourceDraft, branch: FiqhBranch): boolean {
  return draft.branches.includes(branch);
}

/**
 * Turns a branch on or off. The last branch that is on cannot be turned off: at least one source stays searched, so the
 * draft is returned unchanged.
 */
export function toggleBranch(draft: SourceDraft, branch: FiqhBranch): SourceDraft {
  if (isBranchOn(draft, branch)) {
    if (draft.branches.length <= 1) {
      return draft;
    }
    return { ...draft, branches: draft.branches.filter((item) => item !== branch) };
  }
  return { ...draft, branches: ALL_BRANCHES.filter((item) => item === branch || draft.branches.includes(item)) };
}

export function toggleBook(draft: SourceDraft, book: string): SourceDraft {
  return { ...draft, excludedBooks: toggled(draft.excludedBooks, book) };
}

export function toggleAuthor(draft: SourceDraft, author: string): SourceDraft {
  return { ...draft, excludedAuthors: toggled(draft.excludedAuthors, author) };
}

/** How many of `names` are not excluded. */
export function countIncluded(names: readonly string[], excluded: readonly string[]): number {
  return names.filter((name) => !excluded.includes(name)).length;
}

/** Whether a book or author name matches the search text (trimmed; an empty search matches everything). */
export function matchesQuery(name: string, query: string): boolean {
  const needle = query.trim();
  return needle === '' || name.includes(needle);
}

function toggled(list: readonly string[], item: string): string[] {
  return list.includes(item) ? list.filter((value) => value !== item) : [...list, item];
}
