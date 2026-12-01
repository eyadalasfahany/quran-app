import { act } from '@testing-library/react-native';
import { Text } from 'react-native';

import { ThemeProvider, themes } from '@/core/theme';

import { locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { MushafSvgRow, type MushafRowSource } from './MushafSvgRow';

/** A loader stand-in: per-page listeners and revisions, as useMushafPageLoader keeps them. */
function fakeSource() {
  const listeners = new Map<number, Set<() => void>>();
  const revisions = new Map<number, number>();
  const source: MushafRowSource & { load: (page: number) => void; listening: (page: number) => number } = {
    listening: (page) => listeners.get(page)?.size ?? 0,
    load: (page) => {
      revisions.set(page, (revisions.get(page) ?? 0) + 1);
      listeners.get(page)?.forEach((listener) => listener());
    },
    revision: (page) => revisions.get(page) ?? 0,
    subscribe: (page, listener) => {
      const set = listeners.get(page) ?? new Set();
      listeners.set(page, set);
      set.add(listener);
      return () => set.delete(listener);
    },
    want: jest.fn(),
  };
  return source;
}

/**
 * The row as the app ships it: compiled by the React Compiler (app.config.ts `experiments.reactCompiler`), which jest's
 * own transform leaves out. An uncompiled test missed a row that never repainted on device.
 */
function compiledRow(): typeof MushafSvgRow {
  const babel = jest.requireActual<typeof import('@babel/core')>('@babel/core');
  const file = require.resolve('./MushafSvgRow');
  const out = babel.transformFileSync(file, {
    babelrc: false,
    caller: { name: 'metro', platform: 'ios' } as import('@babel/core').TransformCaller,
    configFile: false,
    filename: file,
    plugins: [['babel-plugin-react-compiler', {}]],
    presets: ['babel-preset-expo'],
  });
  const compiled = { exports: {} as { MushafSvgRow?: typeof MushafSvgRow } };
  // Runs the compiled module with jest's require, so it shares React and the theme with the test.
  new Function('require', 'module', 'exports', out!.code!)(require, compiled, compiled.exports);
  expect(out!.code).toContain('react/compiler-runtime');
  return compiled.exports.MushafSvgRow!;
}

describe('MushafSvgRow', () => {
  it('draws its content on an opaque page surface, so the backdrop shows only where no row is', async () => {
    const view = await renderUi(
      <MushafSvgRow page={12} source={fakeSource()} testID="row">
        {() => <Text>FIXTURE row</Text>}
      </MushafSvgRow>,
    );

    expect(view.getByTestId('row')).toHaveStyle({ backgroundColor: themes.light.colors.surfacePage });
    expect(view.getByText('FIXTURE row')).toBeTruthy();
  });

  it('uses the dark page surface under the dark theme', async () => {
    const view = await renderUi(
      <MushafSvgRow page={12} source={fakeSource()} testID="row">
        {() => null}
      </MushafSvgRow>,
      { theme: 'dark' },
    );

    expect(view.getByTestId('row')).toHaveStyle({ backgroundColor: themes.dark.colors.surfacePage });
  });

  it('repaints when its own page loads, and not when another page does', async () => {
    const source = fakeSource();
    const paint = jest.fn(() => null);
    await renderUi(
      <MushafSvgRow page={12} source={source}>
        {paint}
      </MushafSvgRow>,
    );
    paint.mockClear();
    await act(async () => source.load(13));
    expect(paint).not.toHaveBeenCalled();
    await act(async () => source.load(12));
    expect(paint).toHaveBeenCalledTimes(1);
  });

  it('compiled by the React Compiler, still repaints its content when its page loads', async () => {
    const Row = compiledRow();
    const source = fakeSource();
    let loaded = false;
    const view = await renderUi(
      <Row page={12} source={source}>
        {() => <Text>{loaded ? 'FIXTURE loaded' : 'FIXTURE waiting'}</Text>}
      </Row>,
    );
    expect(view.getByText('FIXTURE waiting')).toBeTruthy();
    loaded = true;
    await act(async () => source.load(12));
    expect(view.getByText('FIXTURE loaded')).toBeTruthy();
  });

  it('listens to the new page when the list recycles it for another', async () => {
    const source = fakeSource();
    const paint = jest.fn(() => null);
    const view = await renderUi(
      <MushafSvgRow page={12} source={source}>
        {paint}
      </MushafSvgRow>,
    );
    // The same tree (the theme provider kept): the row keeps its state and only its page changes.
    await act(async () =>
      view.rerender(
        <ThemeProvider name="light">
          <MushafSvgRow page={40} source={source}>
            {paint}
          </MushafSvgRow>
        </ThemeProvider>,
      ),
    );
    expect(source.listening(12)).toBe(0);
    expect(source.listening(40)).toBe(1);
    paint.mockClear();
    await act(async () => source.load(40));
    expect(paint).toHaveBeenCalledTimes(1);
  });

  it('asks for its idle load after each paint', async () => {
    const source = fakeSource();
    await renderUi(
      <MushafSvgRow page={12} source={source}>
        {() => null}
      </MushafSvgRow>,
    );
    expect(source.want).toHaveBeenCalled();
  });

  it.each(locales)('is a plain container for screen readers in %s (the page inside carries the labels)', async (locale) => {
    const view = await renderUi(
      <MushafSvgRow page={12} source={fakeSource()} testID="row">
        {() => <Text>FIXTURE row</Text>}
      </MushafSvgRow>,
      { locale },
    );

    expect(view.getByTestId('row').props.accessibilityRole).toBeUndefined();
    expect(view.getByTestId('row').props.accessible).toBeUndefined();
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/reader/components/MushafSvgRow.tsx')).toEqual([]);
  });
});
