import { pressedVerseKey, resetReaderSelection, useReaderSelection } from './selection';

describe('reader selection', () => {
  beforeEach(() => {
    resetReaderSelection();
  });

  it('keeps the selected verse with its riwayah and numbering', () => {
    useReaderSelection.getState().selectVerse('2:255');
    expect(useReaderSelection.getState()).toMatchObject({ numbering: 'hafs', riwayah: 'hafs', verseKey: '2:255' });

    useReaderSelection.getState().selectVerse('2:253', 'warsh');
    expect(useReaderSelection.getState()).toMatchObject({ numbering: 'riwayah', riwayah: 'warsh', verseKey: '2:253' });
  });

  it('toggles inline tafsir mode and resets with the store', () => {
    expect(useReaderSelection.getState().inlineTafsirOpen).toBe(false);

    useReaderSelection.getState().toggleInlineTafsir();
    expect(useReaderSelection.getState().inlineTafsirOpen).toBe(true);

    useReaderSelection.getState().toggleInlineTafsir();
    expect(useReaderSelection.getState().inlineTafsirOpen).toBe(false);

    useReaderSelection.getState().toggleInlineTafsir();
    resetReaderSelection();
    expect(useReaderSelection.getState().inlineTafsirOpen).toBe(false);
  });

  it('sets and clears the sheet verse, and resets with the store', () => {
    useReaderSelection.getState().setSheetVerseKey('1:2');
    expect(useReaderSelection.getState().sheetVerseKey).toBe('1:2');

    useReaderSelection.getState().setSheetVerseKey(null);
    expect(useReaderSelection.getState().sheetVerseKey).toBeNull();

    useReaderSelection.getState().setSheetVerseKey('1:3');
    resetReaderSelection();
    expect(useReaderSelection.getState().sheetVerseKey).toBeNull();
  });

  it('presses the ayah of the open sheet, and none while no sheet is open', () => {
    expect(pressedVerseKey(useReaderSelection.getState())).toBeNull();

    useReaderSelection.getState().selectVerse('2:255');
    expect(pressedVerseKey(useReaderSelection.getState())).toBeNull();

    useReaderSelection.getState().setSheetVerseKey('1:2');
    expect(pressedVerseKey(useReaderSelection.getState())).toBe('1:2');
  });
});
