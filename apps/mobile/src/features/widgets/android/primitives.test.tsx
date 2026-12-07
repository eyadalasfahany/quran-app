import type { ReactElement } from 'react';

import { WIDGET_FONTS } from './fonts';
import { label, row, startAlign } from './primitives';

type TextProps = { style: { textAlign?: string; width?: string } };

describe('label', () => {
  const options = { color: '#13231f', font: WIDGET_FONTS.medium, size: 12 } as const;

  it('fills its column so Arabic text sits on the right, not the left edge', () => {
    const element = label('الصلاة القادمة', options, true) as ReactElement<TextProps>;

    expect(element.props.style.textAlign).toBe('right');
    expect(element.props.style.width).toBe('match_parent');
  });

  it('aligns English text on the left, also full width', () => {
    const element = label('Next prayer', options, false) as ReactElement<TextProps>;

    expect(element.props.style.textAlign).toBe(startAlign(false));
    expect(element.props.style.width).toBe('match_parent');
  });

  it('ends with an ellipsis past its last line, never silently dropping words («أذكار الصباح» showed as «أذكار»)', () => {
    const element = label('أذكار الصباح', options, true) as ReactElement<{ truncate?: string }>;

    expect(element.props.truncate).toBe('END');
  });

  it('passes a line height only when asked (the Amiri display names)', () => {
    type LineProps = { style: { lineHeight?: number } };
    expect((label('الفجر', options, true) as ReactElement<LineProps>).props.style.lineHeight).toBeUndefined();
    expect((label('الفجر', { ...options, lineHeight: 35 }, true) as ReactElement<LineProps>).props.style.lineHeight).toBe(35);
  });

  it('keeps an inline label its own width, for a row beside other items', () => {
    const element = label('٦:٣٧ م', { ...options, inline: true }, true) as ReactElement<TextProps>;

    expect(element.props.style.width).toBeUndefined();
  });
});

describe('row', () => {
  type RowProps = { style: { width?: string; flex?: number } };

  it('fills its parent’s width, so flex children get space (the progress card’s text column was 0 wide)', () => {
    const element = row([], true, { flex: 1 }) as ReactElement<RowProps>;
    expect(element.props.style.width).toBe('match_parent');
    expect(element.props.style.flex).toBe(1);
  });

  it('lets a caller set its own width', () => {
    const element = row([], false, { width: 'wrap_content' }) as ReactElement<RowProps>;
    expect(element.props.style.width).toBe('wrap_content');
  });
});
