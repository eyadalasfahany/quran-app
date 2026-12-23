// The narrowed answer's note and «ابحث في كل المذاهب» button (frame FiqhNarrowedAnswer). Placeholder data only (ADR 0106).
import { fireEvent } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { FiqhNarrowedNote } from './FiqhNarrowedNote';

describe('FiqhNarrowedNote', () => {
  it('says a single madhhab was searched alone, by its name', async () => {
    const view = await renderUi(<FiqhNarrowedNote branches={['hanbali']} />);

    expect(
      view.getByText('بحثنا في مذهب الحنابلة وحده لأنك سألت عنه. السؤال التالي يعود إلى المصادر التي اخترتها.')
    ).toBeOnTheScreen();
  });

  it('says several madhhabs were searched alone, joined with an Arabic comma', async () => {
    const view = await renderUi(<FiqhNarrowedNote branches={['hanafi', 'maliki']} />);

    expect(
      view.getByText('بحثنا في الحنفية، المالكية وحدها لأنك سألت عنها. السؤال التالي يعود إلى المصادر التي اخترتها.')
    ).toBeOnTheScreen();
  });

  it('uses the plural wording for fatwas alone, since fatwas is not a madhhab', async () => {
    const view = await renderUi(<FiqhNarrowedNote branches={['fatwas']} />);

    expect(
      view.getByText('بحثنا في فتاوى وحدها لأنك سألت عنها. السؤال التالي يعود إلى المصادر التي اخترتها.')
    ).toBeOnTheScreen();
  });

  it('reads in English, singular for one source and plural for several', async () => {
    const one = await renderUi(<FiqhNarrowedNote branches={['shafii']} />, { locale: 'en' });
    expect(
      one.getByText(
        'We searched only Shafi\'i because you asked about it. Your next question goes back to the sources you chose.'
      )
    ).toBeOnTheScreen();

    const several = await renderUi(<FiqhNarrowedNote branches={['hanafi', 'hanbali']} />, { locale: 'en' });
    expect(
      several.getByText(
        'We searched only Hanafi, Hanbali because you asked about them. Your next question goes back to the sources you chose.'
      )
    ).toBeOnTheScreen();
  });

  it('shows the search-all button as a button labelled with its text', async () => {
    const view = await renderUi(<FiqhNarrowedNote branches={['hanbali']} onSearchAll={() => {}} testID="note" />);

    const button = view.getByRole('button', { name: 'ابحث في كل المذاهب' });
    expect(button).toBeOnTheScreen();
    expect(button).toHaveProp('accessibilityState', { disabled: false });
  });

  it('calls onSearchAll when the button is pressed', async () => {
    const onSearchAll = jest.fn();
    const view = await renderUi(<FiqhNarrowedNote branches={['hanbali']} onSearchAll={onSearchAll} />);

    fireEvent.press(view.getByRole('button', { name: 'ابحث في كل المذاهب' }));

    expect(onSearchAll).toHaveBeenCalledTimes(1);
  });

  it('blocks the press and marks the button disabled when searchAllDisabled is set', async () => {
    const onSearchAll = jest.fn();
    const view = await renderUi(
      <FiqhNarrowedNote branches={['hanbali']} onSearchAll={onSearchAll} searchAllDisabled />
    );

    const button = view.getByRole('button', { name: 'ابحث في كل المذاهب' });
    expect(button).toHaveProp('accessibilityState', { disabled: true });
    fireEvent.press(button);

    expect(onSearchAll).not.toHaveBeenCalled();
  });

  it('renders no button without onSearchAll, but keeps the note', async () => {
    const view = await renderUi(<FiqhNarrowedNote branches={['hanbali']} />);

    expect(view.queryByRole('button', { name: 'ابحث في كل المذاهب' })).toBeNull();
    expect(view.getByText(/بحثنا في مذهب الحنابلة وحده/)).toBeOnTheScreen();
  });

  it('shows the button label in English', async () => {
    const view = await renderUi(<FiqhNarrowedNote branches={['hanbali']} onSearchAll={() => {}} />, { locale: 'en' });

    expect(view.getByRole('button', { name: 'Search all madhhabs' })).toBeOnTheScreen();
  });

  it('draws in theme tokens, not raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhNarrowedNote.tsx')).toEqual([]);
  });
});
