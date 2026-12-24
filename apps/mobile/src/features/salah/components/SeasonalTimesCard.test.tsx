import { locales, renderUi } from '../../../../jest/render-ui';
import type { Locale } from '@/core/i18n/locale';
import { formatWeekdayDate } from '@/core/i18n/dates';

import type { SeasonalTimes } from '../data/seasonal-times';
import { formatPrayerTime } from '../data/time-format';

import { SeasonalTimesCard } from './SeasonalTimesCard';

const LAST_THIRD = new Date(2027, 1, 8, 2, 40, 0, 0);
const EID_START = new Date(2027, 2, 9, 6, 25, 0, 0);

const NIGHT: SeasonalTimes = { title: 'night', taraweeh: false, zakatFitr: false, eid: null, lastThird: LAST_THIRD };
const RAMADAN: SeasonalTimes = { title: 'ramadan', taraweeh: true, zakatFitr: false, eid: null, lastThird: LAST_THIRD };
const EID: SeasonalTimes = {
  title: 'fitr',
  taraweeh: false,
  zakatFitr: true,
  eid: { name: 'fitr', start: EID_START },
  lastThird: LAST_THIRD,
};

const COPY: Record<Locale, { night: string; ramadan: string; fitr: string; taraweeh: string; lastThird: string; note: string }> = {
  ar: {
    night: 'قيام الليل',
    ramadan: 'رمضان',
    fitr: 'عيد الفطر',
    taraweeh: 'صلاة التراويح',
    lastThird: 'الثلث الأخير من الليل',
    note: 'وقت العيد محسوب: بعد الشروق بربع ساعة. وما يعلنه مسجدك أو بلدك هو المقدَّم.',
  },
  en: {
    night: 'Night prayer',
    ramadan: 'Ramadan',
    fitr: 'Eid al-Fitr',
    taraweeh: 'Taraweeh',
    lastThird: 'Last third of the night',
    note: 'Calculated as 15 minutes after sunrise. The time your mosque or country announces comes first.',
  },
};

describe('SeasonalTimesCard', () => {
  it.each(locales)('an ordinary night shows only the last-third row under the night title (%s)', async (locale) => {
    const view = await renderUi(<SeasonalTimesCard seasonal={NIGHT} />, { locale });

    expect(view.getByText(COPY[locale].night)).toBeTruthy();
    expect(view.getByTestId('salah-seasonal-row-lastThird')).toBeTruthy();
    expect(view.getByText(COPY[locale].lastThird)).toBeTruthy();
    expect(view.getByText(formatPrayerTime(LAST_THIRD, locale))).toBeTruthy();
    expect(view.queryByTestId('salah-seasonal-row-taraweeh')).toBeNull();
    expect(view.queryByTestId('salah-seasonal-row-zakatFitr')).toBeNull();
    expect(view.queryByTestId('salah-seasonal-row-eid')).toBeNull();
    expect(view.queryByTestId('salah-seasonal-note')).toBeNull();
  });

  it.each(locales)('in Ramadan shows Taraweeh with its window and no clock time (%s)', async (locale) => {
    const view = await renderUi(<SeasonalTimesCard seasonal={RAMADAN} />, { locale });

    expect(view.getByText(COPY[locale].ramadan)).toBeTruthy();
    expect(view.getByTestId('salah-seasonal-row-taraweeh')).toBeTruthy();
    expect(view.getByText(COPY[locale].taraweeh)).toBeTruthy();
    expect(view.getByTestId('salah-bell-taraweeh')).toBeTruthy();
    expect(view.queryByTestId('salah-seasonal-row-zakatFitr')).toBeNull();
  });

  it.each(locales)('on Eid day shows Zakat al-Fitr, the Eid row with its date and time, and the note (%s)', async (locale) => {
    const view = await renderUi(<SeasonalTimesCard seasonal={EID} />, { locale });

    expect(view.getByText(COPY[locale].fitr)).toBeTruthy();
    expect(view.getByTestId('salah-seasonal-row-zakatFitr')).toBeTruthy();
    expect(view.getByTestId('salah-seasonal-row-eid')).toBeTruthy();
    expect(view.getByTestId('salah-seasonal-row-eid')).toHaveTextContent(new RegExp(formatWeekdayDate(EID_START, locale)));
    expect(view.getByText(formatPrayerTime(EID_START, locale))).toBeTruthy();
    expect(view.getByTestId('salah-seasonal-note')).toHaveTextContent(COPY[locale].note);
  });

  it('shows the note only with the Eid row', async () => {
    const view = await renderUi(<SeasonalTimesCard seasonal={RAMADAN} />);

    expect(view.queryByTestId('salah-seasonal-note')).toBeNull();
  });

  it('draws the rows in order: Taraweeh, Zakat al-Fitr, Eid, last third', async () => {
    const view = await renderUi(<SeasonalTimesCard seasonal={{ ...EID, taraweeh: true }} />);

    const rowIds = view.getAllByTestId(/^salah-seasonal-row-\w+$/).map((row) => row.props.testID);
    expect(rowIds).toEqual(['salah-seasonal-row-taraweeh', 'salah-seasonal-row-zakatFitr', 'salah-seasonal-row-eid', 'salah-seasonal-row-lastThird']);
  });

  it('gives each row its own bell, off until the user turns it on (ADR 0144)', async () => {
    const view = await renderUi(<SeasonalTimesCard seasonal={{ ...EID, taraweeh: true }} />);

    for (const key of ['taraweeh', 'zakatFitr', 'eid', 'lastThird']) {
      expect(view.getByTestId(`salah-bell-${key}`)).toBeTruthy();
      expect(view.queryByTestId(`salah-seasonal-row-${key}-bell-slot`)).toBeNull();
    }
  });

  it('uses its own testID root', async () => {
    const view = await renderUi(<SeasonalTimesCard seasonal={NIGHT} testID="custom" />);

    expect(view.getByTestId('custom-row-lastThird')).toBeTruthy();
  });
});
