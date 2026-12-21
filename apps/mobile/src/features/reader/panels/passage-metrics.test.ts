import { PASSAGE_LINE_HEIGHT_RATIO, passageMetrics } from './passage-metrics';

describe('passage metrics', () => {
  it('uses the body size scaled by the reader setting, with the shared leading', () => {
    expect(passageMetrics(17, 1)).toEqual({ fontSize: 17, lineHeight: Math.round(17 * PASSAGE_LINE_HEIGHT_RATIO) });
    expect(passageMetrics(17, 1.25)).toEqual({ fontSize: 21.25, lineHeight: Math.round(21.25 * PASSAGE_LINE_HEIGHT_RATIO) });
  });

  it('falls back to 17 when the body style has no size', () => {
    expect(passageMetrics(undefined, 1).fontSize).toBe(17);
  });
});
