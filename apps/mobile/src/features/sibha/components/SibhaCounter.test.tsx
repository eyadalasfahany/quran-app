import { fireEvent, type RenderResult } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { themes } from '@/core/theme';
import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { beadMaterials } from '../art/bead-materials';
import { SibhaCounter } from './SibhaCounter';

const HIDDEN = { includeHiddenElements: true };

// A bead counts when it is gold or the current bead: a moving bead shows its look through its layers, a still one
// through its gradient.
function countedBeads(view: RenderResult) {
  const stone = beadMaterials('light').stone[1];
  return view.getAllByTestId(/^sibha-counter-beads-bead-\d+$/, HIDDEN).filter((bead, index) => {
    const layer = view.queryByTestId(`sibha-counter-beads-bead-${index}-stone`, HIDDEN);
    if (layer !== null) {
      return flatStyle(layer.props.style).opacity === 0;
    }
    return !String(flatStyle(bead.props.style).backgroundImage).includes(stone);
  });
}

describe('SibhaCounter', () => {
  it('shows the count in Arabic digits with its target under it', async () => {
    const view = await renderUi(<SibhaCounter count={33} onReset={jest.fn()} onTap={jest.fn()} target={100} />);

    expect(view.getByTestId('sibha-counter-count')).toHaveTextContent('٣٣');
    expect(view.getByText('من ١٠٠')).toBeOnTheScreen();
  });

  it('shows only the count when there is no target', async () => {
    const view = await renderUi(<SibhaCounter count={7} onReset={jest.fn()} onTap={jest.fn()} target={null} />);

    expect(view.getByTestId('sibha-counter-count')).toHaveTextContent('٧');
    expect(view.queryByText(/من/)).toBeNull();
    expect(view.queryByTestId('sibha-counter-target')).toBeNull();
  });

  it('counts the beads up to the count when there is a target', async () => {
    const view = await renderUi(<SibhaCounter count={3} onReset={jest.fn()} onTap={jest.fn()} target={100} />);

    expect(view.getByTestId('sibha-counter-beads', HIDDEN)).toBeOnTheScreen();
    expect(countedBeads(view)).toHaveLength(3);
  });

  it('shows the place on the string without a target too, as a real misbaha does', async () => {
    const view = await renderUi(<SibhaCounter count={50} onReset={jest.fn()} onTap={jest.fn()} target={null} />);

    expect(countedBeads(view)).toHaveLength(17);
  });

  it('counts a tap on the counter itself', async () => {
    const onTap = jest.fn();
    const view = await renderUi(<SibhaCounter count={0} onReset={jest.fn()} onTap={onTap} target={33} />);

    await fireEvent.press(view.getByRole('button', { name: 'العداد' }));

    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('exposes the counter as a button with its value and a reset action', async () => {
    const onReset = jest.fn();
    const view = await renderUi(<SibhaCounter count={33} onReset={onReset} onTap={jest.fn()} target={100} />);

    const counter = view.getByRole('button', { name: 'العداد' });
    expect(counter.props.accessibilityValue).toEqual({ text: '٣٣ من ١٠٠' });
    expect(counter.props.accessibilityHint).toBe('اضغط للعدّ');

    await fireEvent(counter, 'accessibilityAction', { nativeEvent: { actionName: 'reset' } });
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('reads the value in English with Western digits', async () => {
    const view = await renderUi(<SibhaCounter count={33} onReset={jest.fn()} onTap={jest.fn()} target={100} />, {
      locale: 'en',
    });

    expect(view.getByTestId('sibha-counter-count')).toHaveTextContent('33');
    expect(view.getByText('of 100')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Counter' }).props.accessibilityValue).toEqual({ text: '33 of 100' });
  });

  it('shows no rounds and no pill while no round is complete', async () => {
    const view = await renderUi(<SibhaCounter count={5} onReset={jest.fn()} onTap={jest.fn()} rounds={0} target={33} />);

    expect(view.getByTestId('sibha-counter-target')).toHaveTextContent('من ٣٣');
    expect(view.queryByText(/الدورة/)).toBeNull();
    expect(view.queryByTestId('sibha-counter-rounds')).toBeNull();
    expect(view.getByRole('button', { name: 'العداد' }).props.accessibilityValue).toEqual({ text: '٥ من ٣٣' });
  });

  it('shows the completed rounds on the line under the count, with no pill above it', async () => {
    const view = await renderUi(<SibhaCounter count={5} onReset={jest.fn()} onTap={jest.fn()} rounds={2} target={33} />);

    expect(view.getByText('من ٣٣ · الدورة ٢')).toBeOnTheScreen();
    expect(view.queryByTestId('sibha-counter-rounds')).toBeNull();
    expect(view.getByRole('button', { name: 'العداد' }).props.accessibilityValue).toEqual({
      text: '٥ من ٣٣، الدورة ٢',
    });
  });

  it('hides the rounds without a target, since no target means no rounds', async () => {
    const view = await renderUi(<SibhaCounter count={40} onReset={jest.fn()} onTap={jest.fn()} rounds={3} target={null} />);

    expect(view.queryByText(/الدورة/)).toBeNull();
    expect(view.getByRole('button', { name: 'العداد' }).props.accessibilityValue).toEqual({ text: '٤٠' });
  });

  it('reads the round in English', async () => {
    const view = await renderUi(<SibhaCounter count={1} onReset={jest.fn()} onTap={jest.fn()} rounds={1} target={99} />, {
      locale: 'en',
    });

    expect(view.getByText('of 99 · Round 1')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Counter' }).props.accessibilityValue).toEqual({
      text: '1 of 99, round 1',
    });
  });

  it.each([
    ['light', themes.light.colors.brand],
    ['dark', themes.dark.colors.ink],
  ] as const)('draws the count in Figma\'s colour in %s: brand green in light, ink in dark', async (theme, colour) => {
    const view = await renderUi(<SibhaCounter count={5} onReset={jest.fn()} onTap={jest.fn()} target={33} />, { theme });

    expect(flatStyle(view.getByTestId('sibha-counter-count').props.style).color).toBe(colour);
  });

  it('sets the count in IBM Plex Sans Arabic SemiBold, not Amiri', async () => {
    const view = await renderUi(<SibhaCounter count={5} onReset={jest.fn()} onTap={jest.fn()} target={33} />);

    expect(flatStyle(view.getByTestId('sibha-counter-count').props.style).fontFamily).toBe('IBMPlexSansArabic-SemiBold');
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/sibha/components/SibhaCounter.tsx')).toEqual([]);
  });
});

describe('SibhaCounter size (ADR 0036)', () => {
  it('draws the counter at the size it is given, its height including the tassel', async () => {
    const view = await renderUi(<SibhaCounter count={33} onReset={jest.fn()} onTap={jest.fn()} size={200} target={100} />);

    expect(flatStyle(view.getByTestId('sibha-counter').props.style)).toMatchObject({ width: 200 });
    expect(flatStyle(view.getByTestId('sibha-counter').props.style).height).toBeCloseTo(200 * (380 / 300), 5);
  });

  it('scales the count with the string, so it still fits a small string', async () => {
    const view = await renderUi(<SibhaCounter count={33} onReset={jest.fn()} onTap={jest.fn()} size={160} target={100} />);

    // 96 × 160 / 300, rounded.
    expect(flatStyle(view.getByTestId('sibha-counter-count').props.style).fontSize).toBe(51);
  });

  it('keeps the 300 frame size and a 96 count on a 108 line by default', async () => {
    const view = await renderUi(<SibhaCounter count={33} onReset={jest.fn()} onTap={jest.fn()} target={100} />);

    expect(flatStyle(view.getByTestId('sibha-counter').props.style)).toMatchObject({ height: 380, width: 300 });
    expect(flatStyle(view.getByTestId('sibha-counter-count').props.style)).toMatchObject({ fontSize: 96, lineHeight: 108 });
  });
});
