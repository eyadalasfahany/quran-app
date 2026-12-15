import type { RenderResult } from '@testing-library/react-native';

type Instance = NonNullable<RenderResult['root']>;

// SVG shapes have no accessibility role, so tests walk the rendered tree by react-native-svg host type
// (RNSVGPath, RNSVGCircle, RNSVGLine, …).
export function svgNodes(root: RenderResult['root'], hostType: string): Instance[] {
  const found: Instance[] = [];
  const walk = (node: Instance) => {
    if ((node.type as unknown) === hostType) found.push(node);
    node.children.forEach((child) => {
      if (typeof child !== 'string') walk(child);
    });
  };
  if (root) walk(root);
  return found;
}
