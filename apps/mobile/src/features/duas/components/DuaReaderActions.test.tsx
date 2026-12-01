import { screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { press } from '../../../../jest/azkar-ui-fixtures';
import { renderUi } from '../../../../jest/render-ui';
import { toggleDuaFavorite } from '../data/favorites-repository';
import { DuaReaderActions } from './DuaReaderActions';

const mockFavorites = new Set<string>();

jest.mock('../data/favorites-repository', () => ({
  toggleDuaFavorite: jest.fn(),
}));

const mockAliases = new Map<string, string[]>();

jest.mock('../data/hooks', () => ({
  useIsDuaFavorite: (duaKey: string) => mockFavorites.has(duaKey),
  useDuaFavoriteKeys: (duaKey: string) => [duaKey, ...(mockAliases.get(duaKey) ?? [])],
}));

const mockToggle = toggleDuaFavorite as jest.Mock;

describe('DuaReaderActions', () => {
  beforeEach(() => {
    mockFavorites.clear();
    mockAliases.clear();
    mockToggle.mockClear();
  });

  it('toggles the favourite of the dua it is given', async () => {
    const onShare = jest.fn();
    await renderUi(<DuaReaderActions duaKey="quran:1:1" onShare={onShare} onTextSize={jest.fn()} textSizeOpen={false} />);
    await press(screen.getByRole('button', { name: 'إضافة إلى المفضلة' }));
    expect(mockToggle).toHaveBeenCalledWith('quran:1:1', undefined, []);
  });

  it('passes the old alias keys of the dua when it toggles, so one dua is one favourite', async () => {
    mockAliases.set('masnun:new', ['masnun:old']);
    await renderUi(<DuaReaderActions duaKey="masnun:new" onShare={jest.fn()} onTextSize={jest.fn()} textSizeOpen={false} />);
    await press(screen.getByRole('button', { name: 'إضافة إلى المفضلة' }));
    expect(mockToggle).toHaveBeenCalledWith('masnun:new', undefined, ['masnun:old']);
  });

  it('labels a saved dua with the remove action', async () => {
    mockFavorites.add('hadeethenc:1');
    await renderUi(<DuaReaderActions duaKey="hadeethenc:1" onShare={jest.fn()} onTextSize={jest.fn()} textSizeOpen={false} />);
    expect(screen.getByRole('button', { name: 'إزالة من المفضلة' })).toBeOnTheScreen();
  });

  it('calls share and text size', async () => {
    const onShare = jest.fn();
    const onTextSize = jest.fn();
    await renderUi(<DuaReaderActions duaKey="quran:1:1" onShare={onShare} onTextSize={onTextSize} textSizeOpen={false} />);
    await press(screen.getByRole('button', { name: 'مشاركة' }));
    await press(screen.getByRole('button', { name: 'حجم النص' }));
    expect(onShare).toHaveBeenCalledTimes(1);
    expect(onTextSize).toHaveBeenCalledTimes(1);
  });

  it('reports the text size toggle as expanded when open', async () => {
    await renderUi(<DuaReaderActions duaKey="quran:1:1" onShare={jest.fn()} onTextSize={jest.fn()} textSizeOpen />);
    expect(screen.getByRole('button', { name: 'حجم النص' }).props.accessibilityState).toEqual({ expanded: true });
  });

  it('renders the English labels', async () => {
    await renderUi(<DuaReaderActions duaKey="quran:1:1" onShare={jest.fn()} onTextSize={jest.fn()} textSizeOpen={false} />, {
      locale: 'en',
    });
    expect(screen.getByRole('button', { name: 'Share' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add to favourites' })).toBeOnTheScreen();
  });
});

describe('DuaReaderActions play slot', () => {
  it('draws the play control after text size, when a Quranic dua passes one', async () => {
    await renderUi(
      <DuaReaderActions
        duaKey="quran:2:1"
        onShare={jest.fn()}
        onTextSize={jest.fn()}
        play={<Text>FIXTURE play control — not a dua</Text>}
        textSizeOpen={false}
      />,
    );

    expect(screen.getByText('FIXTURE play control — not a dua')).toBeOnTheScreen();
  });

  it('draws no play control when none is passed, as for a hadith dua', async () => {
    await renderUi(<DuaReaderActions duaKey="hadeethenc:1" onShare={jest.fn()} onTextSize={jest.fn()} textSizeOpen={false} />);

    expect(screen.queryByRole('button', { name: 'تشغيل' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'إيقاف' })).toBeNull();
  });
});
