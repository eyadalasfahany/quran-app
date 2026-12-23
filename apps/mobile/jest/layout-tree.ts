import { StyleSheet } from 'react-native';

type TreeNode = { props: { style?: unknown }; parent: TreeNode | null };

/**
 * The flex direction of the nearest view that holds both elements (their lowest common ancestor). A test uses it to see
 * whether two blocks sit side by side ('row') or stack ('column' or unset).
 */
export function sharedFlexDirection(a: unknown, b: unknown): string | undefined {
  const ancestors = new Set<TreeNode>();
  for (let node: TreeNode | null = a as TreeNode; node; node = node.parent) {
    ancestors.add(node);
  }
  for (let node: TreeNode | null = (b as TreeNode).parent; node; node = node.parent) {
    if (ancestors.has(node)) {
      return StyleSheet.flatten(node.props.style as never)?.flexDirection;
    }
  }
  return undefined;
}
