import { AzkarWidget } from './AzkarWidget';
import { SCENE_AFTER_SVG, SCENE_EVENING_SVG, SCENE_MORNING_SVG } from './widget-art';
import { widgetContext } from './context';
import { fullSnapshot } from '../snapshot/test-fixtures';
import { ofKind, styleOf, textsOf, walk } from './test-tree';

const now = new Date(2026, 10, 2, 12, 0);
const ctx = (snapshot = fullSnapshot()) => widgetContext({ mode: 'light', now, scheme: 'taybah', snapshot });

describe('AzkarWidget', () => {
  it('shows each session title with a progress ring', () => {
    const texts = textsOf(AzkarWidget(ctx()));
    expect(texts).toEqual(expect.arrayContaining(['SESSION one', 'SESSION two']));
    expect(texts).not.toContain('6 / 24');
    expect(ofKind(AzkarWidget(ctx()), 'SvgWidget').length).toBeGreaterThanOrEqual(2);
  });

  it('gives every session title two lines in a full-width tile, so a long title wraps instead of being clipped', () => {
    const titles = ofKind(AzkarWidget(ctx()), 'TextWidget').filter((node) =>
      String(node.props.text).startsWith('SESSION '),
    );
    expect(titles.length).toBeGreaterThan(0);
    titles.forEach((node) => expect(node.props.maxLines).toBe(2));
    const tiles = walk(AzkarWidget(ctx())).filter(
      (node) => styleOf(node).borderRadius === 16,
    );
    expect(tiles.length).toBeGreaterThan(0);
    tiles.forEach((tile) => expect(styleOf(tile).width).toBe('match_parent'));
  });

  it('shows only the open-the-app text when no Azkar content is stored', () => {
    expect(textsOf(AzkarWidget(ctx(fullSnapshot({ azkar: null }))))).toEqual(['LABEL azkarTitle', 'LABEL azkarEmpty']);
  });

  it('writes the first session last in Arabic so it sits on the right', () => {
    const snapshot = fullSnapshot({
      azkar: {
        sessions: [
          { complete: false, done: 0, id: 'a', title: 'SESSION A', total: 1 },
          { complete: false, done: 0, id: 'b', title: 'SESSION B', total: 1 },
          { complete: false, done: 0, id: 'c', title: 'SESSION C', total: 1 },
        ],
      },
      locale: 'ar',
    });
    const titles = textsOf(AzkarWidget(ctx(snapshot))).filter((text) => text.startsWith('SESSION '));
    expect(titles).toEqual(['SESSION C', 'SESSION B', 'SESSION A']);
  });

  it('picks each scene by the session id, not its position', () => {
    const session = (id: string) => ({ complete: false, done: 0, id, title: `SESSION ${id}`, total: 1 });
    const snapshot = fullSnapshot({ azkar: { sessions: [session('after_prayer'), session('evening'), session('morning')] }, locale: 'en' });
    const scenes = ofKind(AzkarWidget(ctx(snapshot)), 'SvgWidget').map((node) => node.props.svg);
    expect(scenes).toEqual([SCENE_AFTER_SVG, SCENE_EVENING_SVG, SCENE_MORNING_SVG]);
  });
});
