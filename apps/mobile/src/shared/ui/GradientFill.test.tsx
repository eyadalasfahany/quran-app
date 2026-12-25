import { act, fireEvent, render } from '@testing-library/react-native';
import { processColor } from 'react-native';

import { GradientFill } from './GradientFill';

// The SVG tree is read as JSON: the stops are colour numbers and the rectangle's fill names the gradient.
function serialized(node: unknown): string {
  return JSON.stringify(node);
}

describe('GradientFill', () => {
  it('draws the gradient from its two stops', async () => {
    const view = await render(<GradientFill colors={['#f2d58e', '#c9a961']} testID="fill" />);

    const tree = serialized(view.toJSON());
    expect(tree).toContain(String((processColor('#f2d58e') as number) | 0));
    expect(tree).toContain(String((processColor('#c9a961') as number) | 0));
    expect(view.getByTestId('fill')).toBeTruthy();
  });

  it('keeps a translucent stop translucent (a fade over a scene)', async () => {
    const view = await render(<GradientFill colors={['rgba(247, 243, 234, 0)', '#f7f3ea']} />);

    // [offset, colour] pairs: the first colour has no alpha byte, the last one is solid.
    expect(serialized(view.toJSON())).toContain(`"gradient":[0,${0xf7f3ea},1,${(processColor('#f7f3ea') as number) | 0}]`);
  });

  it('fills its rectangle with its own gradient id', async () => {
    const view = await render(<GradientFill colors={['#000000', '#ffffff']} />);

    const tree = serialized(view.toJSON());
    const reference = /"brushRef":"([^"]+)"/.exec(tree);
    expect(reference).not.toBeNull();
    expect(tree).toContain(`"name":"${reference?.[1]}"`);
  });

  it('runs a horizontal gradient from the start edge to the end edge by default', async () => {
    const view = await render(<GradientFill colors={['#000000', '#ffffff']} />);

    const tree = serialized(view.toJSON());
    expect(tree).toContain('"x2":"1"');
    expect(tree).toContain('"y2":"0"');
  });

  it('takes the measured size, so it still fills the box after a rotation', async () => {
    const view = await render(<GradientFill colors={['#000000', '#ffffff']} testID="fill" />);
    for (const width of [180, 420]) {
      await act(async () => {
        fireEvent(view.getByTestId('fill-box'), 'layout', { nativeEvent: { layout: { height: 146, width } } });
      });
      expect(serialized(view.toJSON())).toMatch(new RegExp(`"width":"?${width}"?`));
    }
  });

  it('runs a vertical gradient from top to bottom', async () => {
    const view = await render(<GradientFill colors={['#000000', '#ffffff']} direction="vertical" />);

    const tree = serialized(view.toJSON());
    expect(tree).toContain('"x2":"0"');
    expect(tree).toContain('"y2":"1"');
  });

  it('spreads three stops evenly from the first to the last', async () => {
    const view = await render(<GradientFill colors={['#000000', '#808080', '#ffffff']} />);

    const tree = serialized(view.toJSON());
    // The stops are [offset, colour] pairs in the gradient array: 0, the middle colour at 0.5, then 1.
    expect(tree).toContain('"gradient":[0,');
    expect(tree).toContain(',0.5,' + String((processColor('#808080') as number) | 0) + ',');
    expect(tree).toContain(String((processColor('#808080') as number) | 0));
  });

  it('runs a diagonal gradient from the top-left corner to the bottom-right one, with placed stops', async () => {
    const view = await render(<GradientFill colors={['#000000', '#ffffff']} direction="diagonal" offsets={[0, 0.71]} />);

    const tree = serialized(view.toJSON());
    expect(tree).toContain('"x2":"1"');
    expect(tree).toContain('"y2":"1"');
    expect(tree).toContain(',0.71,' + String((processColor('#ffffff') as number) | 0));
  });
});
