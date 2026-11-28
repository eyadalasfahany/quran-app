import { screen, within } from '@testing-library/react-native';

import { press } from '../../../../jest/azkar-ui-fixtures';
import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import type { SeerahSection } from '../data';
import { FIXTURE_TITLE, makeEvent } from '../fixtures';

import { SeerahListView } from './SeerahListView';

// The header sits below the top safe area; the test device has no safe-area provider, so the inset is fixed here.
jest.mock('@/core/layout/useScreenInsets', () => ({
  useScreenInsets: () => ({ bottom: 34, end: 0, start: 0, top: 47 }),
}));

const titles = { ar: 'السيرة النبوية', en: 'Seerah' } as const;

const names: Record<string, string> = { badr: 'بدر', makkah: 'مكة', madinah: 'المدينة', other: 'أخرى' };
const placeName = (id: string) => names[id] ?? '';

const heading = (n: number) => `[عنوان الباب في الكتاب ${n}]`;
const sections: SeerahSection[] = [1, 2, 3].map((n) => ({ id: `s${n}`, level: 'heading', page: n, position: n, titleAr: heading(n) }));

// Given out of order: the list follows `position`. s2 holds three events in a row; e5 has neither a place nor an age.
const unknown = { ageFrom: null, ageTo: null, placeBasis: 'unstated', placeId: 'other' } as const;
const events = [
  makeEvent({ id: 'e4', position: 4, sectionId: 's2', placeId: 'other', placeBasis: 'unstated', ageFrom: 54, ageTo: 54 }),
  makeEvent({ id: 'e1', position: 1, sectionId: 's1', placeId: 'makkah', ageFrom: 40, ageTo: 40 }),
  makeEvent({ id: 'e2', position: 2, sectionId: 's2', placeId: 'madinah', ageFrom: 53, ageTo: 53 }),
  makeEvent({ id: 'e3', position: 3, sectionId: 's2', placeId: 'madinah', ageFrom: null, ageTo: null }),
  makeEvent({ id: 'e5', position: 5, sectionId: 's3', ...unknown }),
];
const base = { events, onBack: jest.fn(), onOpen: jest.fn(), onToggleView: jest.fn(), placeName, sections };

describe('SeerahListView', () => {
  it.each(locales)('shows the book headings in book order, as headers, in Arabic (%s)', async (locale) => {
    await renderUi(<SeerahListView {...base} />, { locale });
    const headers = screen.getAllByRole('header').filter((node) => String(node.props.children).startsWith('[عنوان الباب'));
    expect(headers.map((node) => node.props.children)).toEqual([heading(1), heading(2), heading(3)]);
  });

  it('puts the consecutive events of one section under one heading, in position order', async () => {
    await renderUi(<SeerahListView {...base} />);
    expect(screen.getAllByText(heading(2))).toHaveLength(1);
    const run = within(screen.getByTestId('seerah-list-rows-e2'));
    expect(run.getAllByRole('button').map((node) => node.props.testID)).toEqual(['seerah-list-rows-e2-e2', 'seerah-list-rows-e2-e3', 'seerah-list-rows-e2-e4']);
    expect(screen.getAllByText(FIXTURE_TITLE)).toHaveLength(events.length);
  });

  it.each(locales)('names the place and the age only when the book gives them (%s)', async (locale) => {
    await renderUi(<SeerahListView {...base} />, { locale });
    const age = (n: string) => (locale === 'ar' ? `عمره ${n} سنة` : `Age ${n}`);
    expect(screen.getByText(`مكة · ${age(locale === 'ar' ? '٤٠' : '40')}`)).toBeOnTheScreen();
    expect(screen.getByText('المدينة')).toBeOnTheScreen();
    expect(screen.getByText(age(locale === 'ar' ? '٥٤' : '54'))).toBeOnTheScreen();
    expect(screen.queryByText(/أخرى|غير محدد|not stated/)).toBeNull();
    // Neither known: the row reads its title alone, with no subtitle line.
    expect(screen.getByTestId('seerah-list-rows-e5-e5').props.accessibilityLabel).toBe(FIXTURE_TITLE);
  });

  it('opens an event', async () => {
    const onOpen = jest.fn();
    await renderUi(<SeerahListView {...base} onOpen={onOpen} />);
    await press(screen.getAllByText(FIXTURE_TITLE)[0] as never);
    expect(onOpen).toHaveBeenCalledWith('e1');
  });

  it('still lists the events of a section it has no heading for', async () => {
    await renderUi(<SeerahListView {...base} sections={[]} />);
    expect(screen.queryByText(heading(1))).toBeNull();
    expect(screen.getAllByText(FIXTURE_TITLE)).toHaveLength(events.length);
  });

  it.each(locales)('the header shows the title and both buttons, below the top inset, and no period chips (%s)', async (locale) => {
    await renderUi(<SeerahListView {...base} />, { locale });
    expect(screen.getByText(titles[locale])).toBeOnTheScreen();
    expect(screen.getByTestId('seerah-list-back')).toBeOnTheScreen();
    expect(screen.getByTestId('seerah-list-toggle')).toBeOnTheScreen();
    expect(flatStyle(screen.getByTestId('seerah-list-header').props.style)).toMatchObject({ paddingTop: 47 });
    expect(screen.queryByTestId('seerah-stage-chips')).toBeNull();
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
  });

  it('toggles back to the map and goes back', async () => {
    const onToggleView = jest.fn();
    const onBack = jest.fn();
    await renderUi(<SeerahListView {...base} onBack={onBack} onToggleView={onToggleView} />);
    await press(screen.getByTestId('seerah-list-toggle'));
    await press(screen.getByTestId('seerah-list-back'));
    expect(onToggleView).toHaveBeenCalledTimes(1);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/seerah/components/SeerahListView.tsx')).toEqual([]);
  });
});
