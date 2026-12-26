import { DatabaseSync } from 'node:sqlite';

import { buildFtsMatch } from './ftsQuery';

describe('buildFtsMatch', () => {
  it('returns null when there is no token', () => {
    expect(buildFtsMatch([])).toBeNull();
    expect(buildFtsMatch(['  '])).toBeNull();
  });

  it('quotes a single-form token as a prefix term, without a group', () => {
    expect(buildFtsMatch(['12'])).toBe('"12"*');
  });

  it('joins the forms of each token with OR and the tokens with AND', () => {
    expect(buildFtsMatch(['حج'])).toBe('("حج"* OR "الحج"* OR "والحج"* OR "فالحج"* OR "بالحج"* OR "كالحج"* OR "للحج"*)');
    expect((buildFtsMatch(['عرفات', 'حج']) ?? '').split(' AND ')).toHaveLength(2);
  });

  it('escapes a double quote inside a token', () => {
    expect(buildFtsMatch(['a"b'])).toContain('"a""b"*');
  });

  it('finds an attached form in a real FTS5 table (word forms, no stemming)', () => {
    const db = new DatabaseSync(':memory:');
    db.exec("CREATE VIRTUAL TABLE t USING fts5(body, tokenize = 'unicode61 remove_diacritics 2')");
    const insert = db.prepare('INSERT INTO t (body) VALUES (?)');
    insert.run('سمعت النبي يخطب بعرفات');
    insert.run('الطواف حول البيت');
    insert.run('ركعتان للطواف');
    insert.run('أيام الحج');

    const count = (query: string | null) =>
      query === null ? 0 : (db.prepare('SELECT count(*) AS n FROM t WHERE t MATCH ?').get(query) as { n: number }).n;

    expect(count(buildFtsMatch(['عرفات']))).toBe(1);
    expect(count(buildFtsMatch(['الطواف']))).toBe(2);
    expect(count(buildFtsMatch(['حج']))).toBe(1);
    expect(count(buildFtsMatch(['عرفات', 'الطواف']))).toBe(0);
    db.close();
  });
});
