import { readFileSync } from 'fs';
import { join } from 'path';

import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { ResultsActions } from './ResultsActions';

const CALLBACKS = () => ({ onRematch: jest.fn(), onCloseRoom: jest.fn(), onLeave: jest.fn() });

describe('ResultsActions', () => {
  it('gives the host «جولة أخرى» and «أغلق الغرفة», and calls back once for each', async () => {
    const callbacks = CALLBACKS();
    await renderUi(<ResultsActions closed={false} hostName="عمر" isHost {...callbacks} />);
    await fireEvent.press(screen.getByRole('button', { name: 'جولة أخرى' }));
    await fireEvent.press(screen.getByRole('button', { name: 'أغلق الغرفة' }));
    expect(callbacks.onRematch).toHaveBeenCalledTimes(1);
    expect(callbacks.onCloseRoom).toHaveBeenCalledTimes(1);
    expect(callbacks.onLeave).not.toHaveBeenCalled();
  });

  it('disables «جولة أخرى» while busy, and does not call back', async () => {
    const callbacks = CALLBACKS();
    await renderUi(<ResultsActions busy closed={false} hostName="عمر" isHost {...callbacks} />);
    await fireEvent.press(screen.getByRole('button', { name: 'جولة أخرى', disabled: true }));
    expect(callbacks.onRematch).not.toHaveBeenCalled();
  });

  it('says a failed request above the buttons, read out as it appears', async () => {
    await renderUi(<ResultsActions closed={false} error="لم يجهز الجميع بعد." hostName="عمر" isHost {...CALLBACKS()} />);
    expect(screen.getByTestId('results-actions-error').props.accessibilityLiveRegion).toBe('polite');
    expect(screen.getByText('لم يجهز الجميع بعد.')).toBeTruthy();
  });

  it('tells a player who may start another round, and offers only «غادر»', async () => {
    const callbacks = CALLBACKS();
    await renderUi(<ResultsActions closed={false} hostName="عمر" isHost={false} {...callbacks} />);
    expect(screen.getByTestId('results-actions-note')).toHaveTextContent('قد يبدأ عمر جولة أخرى');
    expect(screen.queryByRole('button', { name: 'جولة أخرى' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'غادر' }));
    expect(callbacks.onLeave).toHaveBeenCalledTimes(1);
  });

  it('says the room is closed, and offers only «غادر», even to the host', async () => {
    const callbacks = CALLBACKS();
    await renderUi(<ResultsActions closed hostName="عمر" isHost {...callbacks} />);
    expect(screen.getByTestId('results-actions-note')).toHaveTextContent('أُغلقت الغرفة');
    expect(screen.queryByRole('button', { name: 'جولة أخرى' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'أغلق الغرفة' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'غادر' }));
    expect(callbacks.onLeave).toHaveBeenCalledTimes(1);
  });

  it('reads the English words in LTR', async () => {
    await renderUi(<ResultsActions closed={false} hostName="Omar" isHost={false} {...CALLBACKS()} />, { locale: 'en' });
    expect(screen.getByText('Omar may start another round')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Leave' })).toBeTruthy();
  });

  it('uses no raw hex colour in its source', () => {
    expect(readFileSync(join(__dirname, 'ResultsActions.tsx'), 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
