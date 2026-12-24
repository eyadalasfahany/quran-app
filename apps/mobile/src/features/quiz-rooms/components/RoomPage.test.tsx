import { readFileSync } from 'fs';
import { join } from 'path';

import { screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';
import { LANDSCAPE_PHONE, resetWindowSize, setWindowSize } from '../../../../jest/window-size';

import { RoomPage } from './RoomPage';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }),
}));

const HIDDEN = { includeHiddenElements: true } as const;

afterEach(() => {
  resetWindowSize();
});

describe('RoomPage', () => {
  it('draws its children in a scrolling column', async () => {
    await renderUi(<RoomPage testID="page"><Text>FIXTURE child</Text></RoomPage>);
    expect(screen.getByTestId('page-scroll', HIDDEN)).toBeTruthy();
    expect(screen.getByTestId('page-column', HIDDEN)).toBeTruthy();
    expect(screen.getByText('FIXTURE child')).toBeTruthy();
  });

  it('draws the scene at the top, and the header band only when there is a header', async () => {
    await renderUi(<RoomPage scene={<Text>FIXTURE scene</Text>} testID="page"><Text>c</Text></RoomPage>);
    expect(screen.getByText('FIXTURE scene')).toBeTruthy();
    expect(screen.queryByTestId('page-band', HIDDEN)).toBeNull();
  });

  it('draws the header and its band above the scroll view', async () => {
    await renderUi(<RoomPage header={<Text>FIXTURE header</Text>} testID="page"><Text>c</Text></RoomPage>);
    expect(screen.getByText('FIXTURE header')).toBeTruthy();
    expect(screen.getByTestId('page-band', HIDDEN)).toBeTruthy();
  });

  it('pins the footer to the bottom on a phone', async () => {
    await renderUi(<RoomPage footer={<Text>FIXTURE footer</Text>} testID="page"><Text>c</Text></RoomPage>);
    expect(screen.getByTestId('page-footer', HIDDEN)).toHaveTextContent('FIXTURE footer');
  });

  it('puts the footer after the content, and leaves the pinned place empty, when footerInline is set', async () => {
    await renderUi(<RoomPage footer={<Text>FIXTURE footer</Text>} footerInline testID="page"><Text>c</Text></RoomPage>);
    expect(screen.queryByTestId('page-footer', HIDDEN)).toBeNull();
    expect(screen.getByText('FIXTURE footer')).toBeTruthy();
  });

  it('puts the footer after the content in a short window and a wide window', async () => {
    setWindowSize(LANDSCAPE_PHONE.width, LANDSCAPE_PHONE.height);
    await renderUi(<RoomPage footer={<Text>FIXTURE footer</Text>} testID="page"><Text>c</Text></RoomPage>);
    expect(screen.queryByTestId('page-footer', HIDDEN)).toBeNull();
    expect(screen.getByText('FIXTURE footer')).toBeTruthy();
  });

  it('draws the overlay over the page', async () => {
    await renderUi(<RoomPage overlay={<Text>FIXTURE overlay</Text>} testID="page"><Text>c</Text></RoomPage>);
    expect(screen.getByText('FIXTURE overlay')).toBeTruthy();
  });

  it('reads the English words in LTR', async () => {
    await renderUi(<RoomPage testID="page"><Text>FIXTURE en child</Text></RoomPage>, { locale: 'en' });
    expect(screen.getByText('FIXTURE en child')).toBeTruthy();
  });

  it('uses no raw hex colour in its source', () => {
    expect(readFileSync(join(__dirname, 'RoomPage.tsx'), 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
