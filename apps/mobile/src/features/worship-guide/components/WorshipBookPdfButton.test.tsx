import { fireEvent, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { WorshipBookPdfButton } from './WorshipBookPdfButton';

const url = 'https://fixture.example/book.pdf';

afterEach(() => {
  jest.restoreAllMocks();
});

describe('WorshipBookPdfButton', () => {
  it('is a link labelled with the PDF wording', async () => {
    await renderUi(<WorshipBookPdfButton url={url} />);

    expect(screen.getByRole('link', { name: 'الكتاب الأصلي PDF' })).toBeOnTheScreen();
  });

  it('opens the PDF address when pressed', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const view = await renderUi(<WorshipBookPdfButton url={url} />);

    await fireEvent.press(view.getByRole('link'));
    expect(open).toHaveBeenCalledWith(url);
  });

  it('catches a failed open: the pill stays and nothing is thrown', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('FIXTURE no viewer'));
    const view = await renderUi(<WorshipBookPdfButton url={url} />);

    await fireEvent.press(view.getByRole('link'));
    expect(open).toHaveBeenCalledWith(url);
    expect(view.getByRole('link')).toBeOnTheScreen();
  });

  it('reads its label in English', async () => {
    await renderUi(<WorshipBookPdfButton url={url} />, { locale: 'en' });

    expect(screen.getByRole('link', { name: 'Original book, PDF' })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/worship-guide/components/WorshipBookPdfButton.tsx')).toEqual([]);
  });
});
