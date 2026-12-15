import { I18nManager } from 'react-native';

import { svgNodes } from '../../../../jest/svg-host';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { locales, renderUi, svgPaint } from '../../../../jest/render-ui';
import { themes } from '@/core/theme';

import { ProgressArc } from './ProgressArc';

describe('ProgressArc', () => {
  it('draws the track in the line colour and the arc in brand', async () => {
    const view = await renderUi(<ProgressArc fraction={0.5} gap={2} size={72} stroke={6} />);
    const [track] = svgNodes(view.root, 'RNSVGCircle');
    const [arc] = svgNodes(view.root, 'RNSVGPath');

    expect(track?.props.stroke).toEqual(svgPaint(themes.light.colors.line));
    expect(track?.props.strokeWidth).toBe(6);
    expect(arc?.props.stroke).toEqual(svgPaint(themes.light.colors.brand));
    expect(arc?.props.strokeLinecap).toBe(1);
  });

  it('draws only the track when nothing is read', async () => {
    const view = await renderUi(<ProgressArc fraction={0} gap={2} size={72} stroke={6} />);

    expect(svgNodes(view.root, 'RNSVGPath')).toHaveLength(0);
    expect(svgNodes(view.root, 'RNSVGCircle')).toHaveLength(1);
  });

  it.each(locales)('runs clockwise in LTR and counter-clockwise in RTL (%s)', async (locale) => {
    const view = await renderUi(<ProgressArc fraction={0.25} gap={2} size={72} stroke={6} />, { locale });
    const [path] = svgNodes(view.root, 'RNSVGPath');

    expect(path?.props.d).toBe(locale === 'ar' ? 'M36 5 A31 31 0 0 0 5 36' : 'M36 5 A31 31 0 0 1 67 36');
    expect(I18nManager.isRTL).toBe(locale === 'ar');
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(featureComponentLiterals('features/reading-stats/components/ProgressArc.tsx')).toEqual([]);
  });
});
