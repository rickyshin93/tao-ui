import type { InternalNamePath } from './form-types';

interface InternalFieldMeta {
  touched: boolean;
  validating: boolean;
  validated: boolean;
  errors: string[];
  warnings: string[];
  validateSeq: number;
}

function createEmptyMeta(): InternalFieldMeta {
  return {
    touched: false,
    validating: false,
    validated: false,
    errors: [],
    warnings: [],
    validateSeq: 0,
  };
}

class MetaNode {
  value?: InternalFieldMeta;
  children?: Map<string | number, MetaNode>;
}

/** Numeric children are entire list rows, including metadata for unmounted descendants. */
export class FieldMetaMap {
  private root = new MetaNode();

  private find(path: InternalNamePath, create = false) {
    let node = this.root;
    for (const key of path) {
      let child = node.children?.get(key);
      if (!child) {
        if (!create) return;
        child = new MetaNode();
        node.children ??= new Map();
        node.children.set(key, child);
      }
      node = child;
    }
    return node;
  }

  get(path: InternalNamePath) {
    return this.find(path)?.value;
  }

  ensure(path: InternalNamePath) {
    const node = this.find(path, true)!;
    node.value ??= createEmptyMeta();
    return node.value;
  }

  clear() {
    this.root = new MetaNode();
  }

  delete(path: InternalNamePath) {
    const remove = (node: MetaNode, depth: number): boolean => {
      if (depth === path.length) node.value = undefined;
      else {
        const key = path[depth];
        const child = node.children?.get(key);
        if (child && remove(child, depth + 1)) node.children?.delete(key);
      }
      return !node.value && !node.children?.size;
    };
    remove(this.root, 0);
  }

  remapRows(path: InternalNamePath, remap: (index: number) => number | null) {
    const node = this.find(path);
    if (!node?.children) return;
    const next = new Map<string | number, MetaNode>();
    for (const [key, child] of node.children) {
      const mapped = typeof key === 'number' ? remap(key) : key;
      if (mapped !== null) next.set(mapped, child);
    }
    node.children = next.size ? next : undefined;
    if (!node.children && !node.value) this.delete(path);
  }
}
