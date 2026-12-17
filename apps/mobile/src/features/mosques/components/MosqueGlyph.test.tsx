import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { MosqueGlyph } from './MosqueGlyph';

describe('MosqueGlyph', () => {
  it('draws a mosque mark and stays out of the accessibility tree', async () => {
    await renderUi(<MosqueGlyph color="#173f32" testID="mosque-glyph" />);

    const glyph = screen.getByTestId('mosque-glyph', { includeHiddenElements: true });
    expect(glyph).toBeOnTheScreen();
    expect(glyph.props.accessibilityElementsHidden).toBe(true);
  });
});
