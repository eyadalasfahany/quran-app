// The source list for the filter sheet (ADR 0114). Placeholder book names only; the API is mocked.
import { act } from '@testing-library/react-native';
import { useEffect } from 'react';
import { View } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';
import { fetchSources, type FiqhSourceList } from '../api/fiqh-api';

import { useFiqhSourceList } from './useFiqhSourceList';

jest.mock('../api/fiqh-api', () => ({
  fetchSources: jest.fn(),
}));

const LIST: FiqhSourceList = { branches: [{ branch: 'hanafi', books: ['كتاب تجريبي ١'], authors: [] }] };

type Api = ReturnType<typeof useFiqhSourceList>;

// Renders the hook and hands its latest value out, so each test can call it.
function probe() {
  const latest: { current: Api | null } = { current: null };
  function Probe() {
    const value = useFiqhSourceList();
    useEffect(() => {
      latest.current = value;
    });
    latest.current = value;
    return <View />;
  }
  return { latest, element: <Probe /> };
}

describe('useFiqhSourceList', () => {
  beforeEach(() => {
    jest.mocked(fetchSources).mockReset();
  });

  it('starts with no list and loads it on the first call', async () => {
    jest.mocked(fetchSources).mockResolvedValue(LIST);
    const { latest, element } = probe();
    await renderUi(element);

    expect(latest.current?.list).toBeNull();
    await act(async () => {
      await latest.current?.ensureLoaded();
    });

    expect(latest.current?.list).toEqual(LIST);
    expect(fetchSources).toHaveBeenCalledTimes(1);
  });

  it('does not fetch again once the list is loaded', async () => {
    jest.mocked(fetchSources).mockResolvedValue(LIST);
    const { latest, element } = probe();
    await renderUi(element);

    await act(async () => {
      await latest.current?.ensureLoaded();
      await latest.current?.ensureLoaded();
    });

    expect(fetchSources).toHaveBeenCalledTimes(1);
  });

  it('tries again after a failed fetch, and keeps no list while it fails', async () => {
    jest.mocked(fetchSources).mockResolvedValueOnce(null).mockResolvedValueOnce(LIST);
    const { latest, element } = probe();
    await renderUi(element);

    await act(async () => {
      await latest.current?.ensureLoaded();
    });
    expect(latest.current?.list).toBeNull();

    await act(async () => {
      await latest.current?.ensureLoaded();
    });
    expect(latest.current?.list).toEqual(LIST);
    expect(fetchSources).toHaveBeenCalledTimes(2);
  });

  it('does not start a second fetch while one is running', async () => {
    let finish: (value: FiqhSourceList) => void = () => undefined;
    jest.mocked(fetchSources).mockReturnValue(new Promise((done) => (finish = done)));
    const { latest, element } = probe();
    await renderUi(element);

    await act(async () => {
      void latest.current?.ensureLoaded();
      void latest.current?.ensureLoaded();
    });
    expect(fetchSources).toHaveBeenCalledTimes(1);

    await act(async () => {
      finish(LIST);
    });
    expect(latest.current?.list).toEqual(LIST);
  });
});
