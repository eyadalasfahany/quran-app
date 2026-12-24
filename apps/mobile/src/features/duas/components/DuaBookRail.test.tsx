import { fireEvent, screen } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { DuaBookRail, type DuaBookRailItem } from './DuaBookRail';

function makeItems(onPress = jest.fn()): DuaBookRailItem[] {
  return [
    { id: 'hadithbook:fixture-a:1', name: 'FIXTURE book A', countText: 'FIXTURE count A', collectionSlug: 'fixture-a', onPress },
    { id: 'hadithbook:fixture-b:2', name: 'FIXTURE book B', countText: 'FIXTURE count B', collectionSlug: 'fixture-b', onPress },
  ];
}

describe('DuaBookRail', () => {
  it('draws one button per book, labelled with its name and count', async () => {
    await renderUi(<DuaBookRail items={makeItems()} />);

    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'FIXTURE book A، FIXTURE count A' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'FIXTURE book B، FIXTURE count B' })).toBeOnTheScreen();
  });

  it('draws the count under each cover', async () => {
    await renderUi(<DuaBookRail items={makeItems()} />);

    expect(screen.getByText('FIXTURE count A')).toBeOnTheScreen();
    expect(screen.getByText('FIXTURE count B')).toBeOnTheScreen();
  });

  it('hides the cover from VoiceOver and TalkBack: the button speaks for it', async () => {
    await renderUi(<DuaBookRail items={makeItems()} />);

    expect(screen.queryByRole('image')).toBeNull();
  });

  it('calls the book it was pressed for', async () => {
    const onPress = jest.fn();
    await renderUi(<DuaBookRail items={makeItems(onPress)} />);

    fireEvent.press(screen.getByRole('button', { name: 'FIXTURE book B، FIXTURE count B' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is a horizontal rail with a test id per book', async () => {
    await renderUi(<DuaBookRail items={makeItems()} testID="fixture-rail" />);

    expect(screen.getByTestId('fixture-rail')).toBeOnTheScreen();
    expect(screen.getByTestId('fixture-rail-hadithbook:fixture-a:1')).toBeOnTheScreen();
  });

  it('draws no books and no buttons for an empty list', async () => {
    await renderUi(<DuaBookRail items={[]} />);

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('reads its labels in English', async () => {
    await renderUi(<DuaBookRail items={makeItems()} />, { locale: 'en' });

    expect(screen.getByRole('button', { name: 'FIXTURE book A, FIXTURE count A' })).toBeOnTheScreen();
  });

  it('uses no raw colours and no literal strings', () => {
    expect(rawColorLiteralsInFeature('src/features/duas/components/DuaBookRail.tsx')).toEqual([]);
    expect(featureComponentLiterals('features/duas/components/DuaBookRail.tsx')).toEqual([]);
  });
});
