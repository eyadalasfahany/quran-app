// The content of the source sheet (frame FiqhSourceFilter, ADR 0114). Placeholder book and author names only.
import { fireEvent, waitFor } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';
import type { FiqhSourceList } from '../api/fiqh-api';
import { draftOf, type SourceDraft } from '../utils/sourceSelection';

import { FiqhSourceSheetBody } from './FiqhSourceSheetBody';

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 34, left: 0, right: 0, top: 47 }) };
});

const LIST: FiqhSourceList = {
  branches: [
    { branch: 'hanafi', books: ['كتاب تجريبي ١', 'كتاب تجريبي ٢'], authors: [] },
    { branch: 'maliki', books: ['كتاب تجريبي ٣'], authors: [] },
    { branch: 'shafii', books: [], authors: [] },
    { branch: 'hanbali', books: ['كتاب تجريبي ٤'], authors: [] },
    { branch: 'fatwas', books: [], authors: ['مفتٍ تجريبي ١', 'مفتٍ تجريبي ٢'] },
  ],
};

function body(draft: SourceDraft, onChange = jest.fn(), onFinish = jest.fn(), list: FiqhSourceList | null = LIST) {
  return {
    onChange,
    onFinish,
    element: (
      <FiqhSourceSheetBody draft={draft} list={list} onChange={onChange} onFinish={onFinish} testID="body" />
    ),
  };
}

describe('FiqhSourceSheetBody', () => {
  it('shows the intro, the two headings, a row per madhhab and one for the fatwas', async () => {
    const { element } = body(draftOf(null));
    const view = await renderUi(element, { locale: 'ar' });

    expect(view.getByText('المذاهب الأربعة كلها مختارة في الأصل. إذا ألغيت أحدها ذكرنا ذلك في الإجابة.')).toBeOnTheScreen();
    expect(view.getByRole('header', { name: 'المذاهب' })).toBeOnTheScreen();
    expect(view.getByRole('header', { name: 'الفتاوى' })).toBeOnTheScreen();
    for (const name of ['الحنفية', 'المالكية', 'الشافعية', 'الحنابلة', 'فتاوى']) {
      expect(view.getByRole('switch', { name })).toBeOnTheScreen();
    }
  });

  it('shows how many books of each madhhab are searched, in Arabic digits', async () => {
    const { element } = body(draftOf(null));
    const view = await renderUi(element, { locale: 'ar' });

    expect(view.getByText('٢ كتب من ٢')).toBeOnTheScreen();
    expect(view.getByText('كل الفتاوى')).toBeOnTheScreen();
  });

  it('says a madhhab that is off is not searched, and reports the change', async () => {
    const { element, onChange } = body(draftOf(null));
    const view = await renderUi(element, { locale: 'ar' });

    fireEvent(view.getByRole('switch', { name: 'المالكية' }), 'valueChange', false);

    expect(onChange).toHaveBeenCalledTimes(1);
    const next = onChange.mock.calls[0]?.[0] as SourceDraft;
    expect(next.branches).toEqual(['hanafi', 'shafii', 'hanbali', 'fatwas']);
  });

  it('shows «لن يُبحث فيه» for a madhhab that is off', async () => {
    const { element } = body({ branches: ['hanafi', 'fatwas'], excludedBooks: [], excludedAuthors: [] });
    const view = await renderUi(element, { locale: 'ar' });

    expect(view.getAllByText('لن يُبحث فيه').length).toBeGreaterThan(0);
  });

  it('locks the switch of the last branch that is on', async () => {
    const { element } = body({ branches: ['hanbali'], excludedBooks: [], excludedAuthors: [] });
    const view = await renderUi(element, { locale: 'ar' });

    expect(view.getByRole('switch', { name: 'الحنابلة' })).toHaveProp('accessibilityState', { checked: true, disabled: true });
  });

  it('opens a madhhab\'s books and reports a book left out', async () => {
    const { element, onChange } = body(draftOf(null));
    const view = await renderUi(element, { locale: 'ar' });

    fireEvent.press(view.getAllByRole('button', { name: 'اضغط لاختيار الكتب' })[0] as NonNullable<ReturnType<typeof view.getAllByRole>[number]>);
    await waitFor(() => expect(view.getByRole('checkbox', { name: 'كتاب تجريبي ٢' })).toBeOnTheScreen());
    fireEvent.press(view.getByRole('checkbox', { name: 'كتاب تجريبي ٢' }));

    expect((onChange.mock.calls[0]?.[0] as SourceDraft).excludedBooks).toEqual(['كتاب تجريبي ٢']);
  });

  it('lists fatwa authors under the fatwas row and reports one left out', async () => {
    const { element, onChange } = body(draftOf(null));
    const view = await renderUi(element, { locale: 'ar' });

    fireEvent.press(view.getByRole('button', { name: 'اضغط لاختيار المشايخ' }));
    await waitFor(() => expect(view.getByRole('checkbox', { name: 'مفتٍ تجريبي ١' })).toBeOnTheScreen());
    fireEvent.press(view.getByRole('checkbox', { name: 'مفتٍ تجريبي ١' }));

    expect((onChange.mock.calls[0]?.[0] as SourceDraft).excludedAuthors).toEqual(['مفتٍ تجريبي ١']);
  });

  it('shows a book under a madhhab that is off as unchangeable', async () => {
    const { element } = body({ branches: ['hanafi', 'fatwas'], excludedBooks: [], excludedAuthors: [] });
    const view = await renderUi(element, { locale: 'ar' });

    fireEvent.press(view.getByRole('button', { name: 'اضغط لاختيار الكتب' }));
    expect(view.queryByRole('checkbox', { name: 'كتاب تجريبي ٣' })).toBeNull();
  });

  it('filters the books by the search text and says when nothing matches', async () => {
    const { element } = body(draftOf(null));
    const view = await renderUi(element, { locale: 'ar' });

    fireEvent.changeText(view.getByLabelText('ابحث في الكتب والمشايخ'), 'كتاب تجريبي ٤');
    await waitFor(() => expect(view.getByRole('checkbox', { name: 'كتاب تجريبي ٤' })).toBeOnTheScreen());
    expect(view.queryByRole('checkbox', { name: 'كتاب تجريبي ١' })).toBeNull();

    fireEvent.changeText(view.getByLabelText('ابحث في الكتب والمشايخ'), 'غير موجود');
    await waitFor(() => expect(view.getByText('لا توجد كتب ولا مشايخ بهذا الاسم')).toBeOnTheScreen());
  });

  it('shows only the branch rows, with no book lists, when the list could not be read', async () => {
    const { element } = body(draftOf(null), jest.fn(), jest.fn(), null);
    const view = await renderUi(element, { locale: 'ar' });

    expect(view.getByRole('switch', { name: 'الحنفية' })).toBeOnTheScreen();
    expect(view.queryByRole('button', { name: 'اضغط لاختيار الكتب' })).toBeNull();
  });

  it('resets the draft to every source when reset is pressed', async () => {
    const { element, onChange } = body({ branches: ['hanafi'], excludedBooks: ['كتاب تجريبي ١'], excludedAuthors: [] });
    const view = await renderUi(element, { locale: 'ar' });

    fireEvent.press(view.getByRole('button', { name: 'إعادة الضبط' }));

    expect(onChange).toHaveBeenCalledWith(draftOf(null));
  });

  it('finishes when done is pressed outside a card', async () => {
    const { element, onFinish } = body(draftOf(null));
    const view = await renderUi(element, { locale: 'ar' });

    fireEvent.press(view.getByRole('button', { name: 'تم' }));

    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('reads in English', async () => {
    const { element } = body({ branches: ['hanafi', 'fatwas'], excludedBooks: [], excludedAuthors: [] });
    const view = await renderUi(element, { locale: 'en' });

    expect(view.getByRole('header', { name: 'Madhhabs' })).toBeOnTheScreen();
    expect(view.getAllByText('Not searched').length).toBeGreaterThan(0);
  });

  it('uses theme tokens, with no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhSourceSheetBody.tsx')).toEqual([]);
  });
});
