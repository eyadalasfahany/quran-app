import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import type { BookChapter } from '../data/bookModel';

import { WorshipBookContents } from './WorshipBookContents';

const chapter = (title: string[]): BookChapter => ({ title, blocks: [], notes: [1, 0] });

describe('WorshipBookContents', () => {
  it('lists each chapter with its last title line, numbered in Arabic digits', async () => {
    await renderUi(<WorshipBookContents chapters={[chapter(['مقدمة المؤلف']), chapter(['فصل', 'FIXTURE subject'])]} onOpen={jest.fn()} />);

    expect(screen.getByText('المحتويات')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /مقدمة المؤلف/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /FIXTURE subject/ })).toBeOnTheScreen();
    expect(screen.getByText('١')).toBeOnTheScreen();
    expect(screen.getByText('٢')).toBeOnTheScreen();
  });

  it('titles a chapter with no heading as the opening', async () => {
    await renderUi(<WorshipBookContents chapters={[chapter([]), chapter(['FIXTURE two'])]} onOpen={jest.fn()} />);

    expect(screen.getByRole('button', { name: /بداية الكتاب/ })).toBeOnTheScreen();
  });

  it('opens the chapter that was pressed, by its index', async () => {
    const onOpen = jest.fn();
    const view = await renderUi(<WorshipBookContents chapters={[chapter(['FIXTURE one']), chapter(['FIXTURE two'])]} onOpen={onOpen} />);

    await fireEvent.press(view.getByTestId('worship-book-contents-1'));
    expect(onOpen).toHaveBeenCalledWith(1);
  });

  it('shows one read row, instead of the contents, for a booklet with one chapter', async () => {
    const onOpen = jest.fn();
    const view = await renderUi(<WorshipBookContents chapters={[chapter(['FIXTURE only'])]} onOpen={onOpen} />);

    expect(screen.queryByText('المحتويات')).toBeNull();
    await fireEvent.press(view.getByRole('button', { name: 'اقرأ الكتاب' }));
    expect(onOpen).toHaveBeenCalledWith(0);
  });

  it('reads the labels in English', async () => {
    await renderUi(<WorshipBookContents chapters={[chapter([]), chapter(['FIXTURE two'])]} onOpen={jest.fn()} />, { locale: 'en' });

    expect(screen.getByText('Contents')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Opening/ })).toBeOnTheScreen();
    expect(screen.getByText('1')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/worship-guide/components/WorshipBookContents.tsx')).toEqual([]);
  });
});
