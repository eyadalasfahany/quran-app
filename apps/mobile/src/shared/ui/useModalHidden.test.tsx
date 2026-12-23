import { renderHook } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { useModalHidden } from './useModalHidden';

const original = Platform.OS;
const setPlatform = (os: string) => Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });

describe('useModalHidden', () => {
  afterEach(() => setPlatform(original));

  it('on Android calls onHidden once, when the modal closes', async () => {
    setPlatform('android');
    const onHidden = jest.fn();
    const view = await renderHook(({ visible }: { visible: boolean }) => useModalHidden(visible, onHidden), { initialProps: { visible: false } });
    await view.rerender({ visible: true });
    expect(onHidden).not.toHaveBeenCalled();
    await view.rerender({ visible: false });
    await view.rerender({ visible: false });
    expect(onHidden).toHaveBeenCalledTimes(1);
  });

  it('on iOS leaves it to the Modal, which reports after its exit', async () => {
    setPlatform('ios');
    const onHidden = jest.fn();
    const view = await renderHook(({ visible }: { visible: boolean }) => useModalHidden(visible, onHidden), { initialProps: { visible: true } });
    await view.rerender({ visible: false });
    expect(onHidden).not.toHaveBeenCalled();
    expect(view.result.current).toBe(onHidden);
  });
});
