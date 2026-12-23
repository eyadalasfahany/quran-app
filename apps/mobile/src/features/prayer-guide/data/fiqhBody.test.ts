import { parseFiqhBody } from './fiqhBody';

describe('parseFiqhBody', () => {
  it('groups consecutive numbered lines into one list, Arabic and Latin digits', () => {
    expect(parseFiqhBody('FIXTURE intro\n١. FIXTURE one\n٢. FIXTURE two\nFIXTURE after\n1. FIXTURE en')).toEqual([
      { kind: 'paragraph', text: 'FIXTURE intro' },
      {
        kind: 'list',
        items: [
          { number: '١', text: 'FIXTURE one' },
          { number: '٢', text: 'FIXTURE two' },
        ],
      },
      { kind: 'paragraph', text: 'FIXTURE after' },
      { kind: 'list', items: [{ number: '1', text: 'FIXTURE en' }] },
    ]);
  });

  it('makes «مثال:» and "Example:" lines example blocks', () => {
    expect(parseFiqhBody('FIXTURE rule\nمثال: FIXTURE ar\nExample: FIXTURE en')).toEqual([
      { kind: 'paragraph', text: 'FIXTURE rule' },
      { kind: 'example', label: 'مثال:', text: 'FIXTURE ar' },
      { kind: 'example', label: 'Example:', text: 'FIXTURE en' },
    ]);
  });

  it('keeps a line that only mentions a number or the word mid-sentence as a paragraph', () => {
    expect(parseFiqhBody('FIXTURE ٣ مرات\nFIXTURE مثال: inside')).toEqual([
      { kind: 'paragraph', text: 'FIXTURE ٣ مرات' },
      { kind: 'paragraph', text: 'FIXTURE مثال: inside' },
    ]);
  });

  it('skips blank lines and returns nothing for an empty body', () => {
    expect(parseFiqhBody('')).toEqual([]);
    expect(parseFiqhBody('FIXTURE a\n\nFIXTURE b')).toHaveLength(2);
  });
});
