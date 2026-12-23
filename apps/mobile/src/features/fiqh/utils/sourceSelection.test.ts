// The source filter's draft (ADR 0114). Placeholder book and author names only.
import { draftOf, isBranchOn, matchesQuery, selectionOf, toggleAuthor, toggleBook, toggleBranch, countIncluded } from './sourceSelection';

const ALL = ['hanafi', 'maliki', 'shafii', 'hanbali', 'fatwas'] as const;

describe('sourceSelection', () => {
  it('reads null as everything on and nothing excluded', () => {
    expect(draftOf(null)).toEqual({ branches: [...ALL], excludedBooks: [], excludedAuthors: [] });
  });

  it('reads a saved selection, keeping the branch order every answer uses', () => {
    expect(draftOf({ branches: ['fatwas', 'hanafi'], excluded_books: ['كتاب تجريبي ١'] })).toEqual({
      branches: ['hanafi', 'fatwas'],
      excludedBooks: ['كتاب تجريبي ١'],
      excludedAuthors: [],
    });
  });

  it('saves null when the draft leaves nothing out, and the selection otherwise', () => {
    expect(selectionOf(draftOf(null))).toBeNull();
    expect(selectionOf({ branches: [...ALL], excludedBooks: [], excludedAuthors: [] })).toBeNull();
    expect(selectionOf({ branches: ['hanafi'], excludedBooks: [], excludedAuthors: [] })).toEqual({
      branches: ['hanafi'],
      excluded_books: [],
      excluded_authors: [],
    });
    expect(selectionOf({ branches: [...ALL], excludedBooks: ['كتاب تجريبي ١'], excludedAuthors: [] })).toEqual({
      branches: [...ALL],
      excluded_books: ['كتاب تجريبي ١'],
      excluded_authors: [],
    });
  });

  it('turns a branch off and back on, in the answer order', () => {
    const off = toggleBranch(draftOf(null), 'maliki');
    expect(isBranchOn(off, 'maliki')).toBe(false);
    const on = toggleBranch(off, 'maliki');
    expect(on.branches).toEqual([...ALL]);
  });

  it('refuses to turn off the last branch that is on', () => {
    const one = toggleBranch(toggleBranch(toggleBranch(toggleBranch(draftOf(null), 'hanafi'), 'maliki'), 'shafii'), 'fatwas');
    expect(one.branches).toEqual(['hanbali']);
    expect(toggleBranch(one, 'hanbali')).toBe(one);
  });

  it('keeps a branch\'s excluded books when it is turned off and on again', () => {
    const excluded = toggleBook(draftOf(null), 'كتاب تجريبي ١');
    const cycled = toggleBranch(toggleBranch(excluded, 'hanbali'), 'hanbali');
    expect(cycled.excludedBooks).toEqual(['كتاب تجريبي ١']);
  });

  it('toggles a book and an author in and out of the excluded lists', () => {
    const book = toggleBook(draftOf(null), 'كتاب تجريبي ٢');
    expect(book.excludedBooks).toEqual(['كتاب تجريبي ٢']);
    expect(toggleBook(book, 'كتاب تجريبي ٢').excludedBooks).toEqual([]);

    const author = toggleAuthor(draftOf(null), 'مفتٍ تجريبي ١');
    expect(author.excludedAuthors).toEqual(['مفتٍ تجريبي ١']);
    expect(toggleAuthor(author, 'مفتٍ تجريبي ١').excludedAuthors).toEqual([]);
  });

  it('counts the names that are not excluded', () => {
    expect(countIncluded(['أ', 'ب', 'ج'], ['ب'])).toBe(2);
    expect(countIncluded([], ['ب'])).toBe(0);
  });

  it('matches a name against the trimmed search, and an empty search matches all', () => {
    expect(matchesQuery('كتاب تجريبي ١', '  تجريبي ')).toBe(true);
    expect(matchesQuery('كتاب تجريبي ١', '')).toBe(true);
    expect(matchesQuery('كتاب تجريبي ١', 'غير موجود')).toBe(false);
  });
});
