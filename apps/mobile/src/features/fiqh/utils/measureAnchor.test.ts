import type { ComponentRef } from 'react';
import type { View } from 'react-native';

import { measureAnchor } from './measureAnchor';

describe('measureAnchor', () => {
  it('reports the window frame the view measures', () => {
    const view = {
      measureInWindow: (callback: (x: number, y: number, width: number, height: number) => void) => callback(250, 100, 80, 36),
    } as unknown as ComponentRef<typeof View>;
    const onMeasured = jest.fn();

    measureAnchor(view, onMeasured);

    expect(onMeasured).toHaveBeenCalledWith({ x: 250, y: 100, width: 80, height: 36 });
  });

  it('does nothing when the view is not mounted', () => {
    const onMeasured = jest.fn();

    measureAnchor(null, onMeasured);

    expect(onMeasured).not.toHaveBeenCalled();
  });
});
