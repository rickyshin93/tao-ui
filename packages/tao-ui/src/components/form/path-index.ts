import type { InternalNamePath } from './form-types';

class Node<T> {
  entries = new Set<T>();
  children = new Map<string | number, Node<T>>();
}

/** Match field paths without visiting siblings of a changed field. */
export class PathIndex<T> {
  private root = new Node<T>();

  add(path: InternalNamePath, entry: T) {
    let node = this.root;
    const parents = [node];
    for (const segment of path) {
      let child = node.children.get(segment);
      if (!child) {
        child = new Node<T>();
        node.children.set(segment, child);
      }
      node = child;
      parents.push(node);
    }
    node.entries.add(entry);
    return () => {
      node.entries.delete(entry);
      for (let i = path.length; i > 0; i--) {
        if (parents[i].entries.size || parents[i].children.size) break;
        parents[i - 1].children.delete(path[i - 1]);
      }
    };
  }

  collect(
    path: InternalNamePath,
    result: Set<T>,
    scope: 'exact' | 'ancestors' | 'subtree' | 'related',
  ) {
    let node: Node<T> | undefined = this.root;
    for (const segment of path) {
      if (scope === 'related' || scope === 'ancestors')
        for (const entry of node.entries) result.add(entry);
      node = node.children.get(segment);
      if (!node) return;
    }
    const visit = (current: Node<T>) => {
      for (const entry of current.entries) result.add(entry);
      if (scope === 'subtree' || scope === 'related')
        for (const child of current.children.values()) visit(child);
    };
    visit(node);
  }
}
