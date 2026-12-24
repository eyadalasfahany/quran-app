import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';

import { RoomScene } from './RoomScene';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }),
}));

const BASE = { closeLabel: 'إغلاق الغرفة', helpLabel: 'كيف نلعب؟', onClose: () => undefined };

describe('RoomScene', () => {
  it('leaves out the help button where the room has none, and shows the eyebrow, note and action', async () => {
    await renderUi(
      <RoomScene
        {...BASE}
        action={<ActionStub />}
        eyebrow="رمز الغرفة"
        note="من لديه الرمز يستطيع الدخول"
        title={<ActionStub label="الرمز" />}
      />,
    );
    expect(screen.queryByRole('button', { name: 'كيف نلعب؟' })).toBeNull();
    expect(screen.getByText('رمز الغرفة')).toBeTruthy();
    expect(screen.getByText('من لديه الرمز يستطيع الدخول')).toBeTruthy();
    expect(screen.getByText('الرمز')).toBeTruthy();
  });

  it('draws the close and help buttons with their labels, and the title', async () => {
    await renderUi(<RoomScene {...BASE} onHelp={() => undefined} testID="scene" title="غرفة عمر" />);
    expect(screen.getByRole('button', { name: 'إغلاق الغرفة' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'كيف نلعب؟' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'غرفة عمر' })).toBeTruthy();
  });

  it('calls back for close and help', async () => {
    const onClose = jest.fn();
    const onHelp = jest.fn();
    await renderUi(<RoomScene {...BASE} onClose={onClose} onHelp={onHelp} title="غرفة" />);
    await fireEvent.press(screen.getByRole('button', { name: 'إغلاق الغرفة' }));
    await fireEvent.press(screen.getByRole('button', { name: 'كيف نلعب؟' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onHelp).toHaveBeenCalledTimes(1);
  });

});

function ActionStub({ label = 'إجراء' }: { label?: string }) {
  return <Text>{label}</Text>;
}
