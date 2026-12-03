import { assert } from 'emery';
import { hash } from '#hash';
import { HashAlgorithm } from '../hash/algorithm';

type Changes = {
  additions: {
    path: string;
    contents: Uint8Array | { byteLength: number; sha: string };
  }[];
  deletions: string[];
};

const textEncoder = new TextEncoder();

const blobShaCaches = {
  sha1: new WeakMap<Uint8Array, Promise<string>>(),
  sha256: new WeakMap<Uint8Array, Promise<string>>(),
};

export function blobSha(contents: Uint8Array, algorithm: HashAlgorithm) {
  const blobShaCache = blobShaCaches[algorithm];
  const cached = blobShaCache.get(contents);
  if (cached !== undefined) return cached;
  const blobPrefix = textEncoder.encode('blob ' + contents.length + '\0');
  const array = new Uint8Array(blobPrefix.byteLength + contents.byteLength);
  array.set(blobPrefix, 0);
  array.set(contents, blobPrefix.byteLength);
  const digestPromise = hash(algorithm, array);
  blobShaCache.set(contents, digestPromise);
  return digestPromise;
}

export type TreeNode = { entry: TreeEntry; children?: Map<string, TreeNode> };

export function getTreeNodeAtPath(root: Map<string, TreeNode>, path: string) {
  const parts = path.split('/');
  let node: TreeNode | undefined = root.get(parts[0]);
  for (const part of parts.slice(1)) {
    if (!node) return undefined;
    if (!node.children) return undefined;
    node = node.children.get(part);
  }
  return node;
}

export type TreeEntry = {
  path: string;
  mode: string;
  type: string;
  sha: string;
};

type TreeChanges = Map<string, NodeChanges>;
type NodeChanges =
  | Uint8Array
  | { byteLength: number; sha: string }
  | 'delete'
  | TreeChanges;

function getNodeAtPath(tree: TreeChanges, path: string): TreeChanges {
  if (path === '') return tree;
  let node = tree;
  for (const part of path.split('/')) {
    if (!node.has(part)) {
      node.set(part, new Map());
    }
    const innerNode = node.get(part);
    assert(innerNode instanceof Map, 'expected tree');
    node = innerNode;
  }
  return node;
}

function getFilename(path: string) {
  return path.replace(/.*\//, '');
}

function getDirname(path: string) {
  if (!path.includes('/')) return '';
  return path.replace(/\/[^/]+$/, '');
}

export function toTreeChanges(changes: Changes) {
  const changesRoot = new Map();
  for (const deletion of changes.deletions) {
    const parentTree = getNodeAtPath(changesRoot, getDirname(deletion));
    parentTree.set(getFilename(deletion), 'delete');
  }
  for (const addition of changes.additions) {
    const parentTree = getNodeAtPath(changesRoot, getDirname(addition.path));
    parentTree.set(getFilename(addition.path), addition.contents);
  }
  return changesRoot;
}

const SPACE_CHAR_CODE = 32;
const space = new Uint8Array([SPACE_CHAR_CODE]);
const nullchar = new Uint8Array([0]);
const tree = textEncoder.encode('tree ');

// based on https://github.com/isomorphic-git/isomorphic-git/blob/c09dfa20ffe0ab9e6602e0fa172d72ba8994e443/src/models/GitTree.js#L108-L122
export function treeSha(
  children: Map<string, TreeNode>,
  algorithm: HashAlgorithm
) {
  const entries = [...children].map(([name, node]) => ({
    name,
    sha: node.entry.sha,
    mode: node.entry.mode,
  }));
  entries.sort((a, b) => {
    const aName = a.mode === '040000' ? a.name + '/' : a.name;
    const bName = b.mode === '040000' ? b.name + '/' : b.name;
    return aName === bName ? 0 : aName < bName ? -1 : 1;
  });
  const treeObject = entries.flatMap(entry => {
    const mode = textEncoder.encode(entry.mode.replace(/^0/, ''));
    const name = textEncoder.encode(entry.name);
    const sha = hexToBytes(entry.sha);
    return [mode, space, name, nullchar, sha];
  });
  return hash(
    algorithm,
    concatBytes([
      tree,
      textEncoder.encode(
        treeObject.reduce((sum, val) => sum + val.byteLength, 0).toString()
      ),
      nullchar,
      ...treeObject,
    ])
  );
}

function concatBytes(byteArrays: Uint8Array[]) {
  const totalLength = byteArrays.reduce((sum, arr) => sum + arr.byteLength, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const arr of byteArrays) {
    result.set(arr, offset);
    offset += arr.byteLength;
  }
  return result;
}

function hexToBytes(str: string) {
  const bytes = new Uint8Array(str.length / 2);
  for (var i = 0; i < bytes.byteLength; i += 1) {
    const start = i * 2;
    bytes[i] = parseInt(str.slice(start, start + 2), 16);
  }
  return bytes;
}

async function createTreeNodeEntry(
  path: string,
  children: Map<string, TreeNode>,
  algorithm: HashAlgorithm
): Promise<TreeEntry> {
  const sha = await treeSha(children, algorithm);
  return {
    path,
    mode: '040000',
    type: 'tree',
    sha,
  };
}

async function createBlobNodeEntry(
  path: string,
  contents: Uint8Array | { byteLength: number; sha: string },
  algorithm: HashAlgorithm
): Promise<TreeEntry> {
  const sha =
    'sha' in contents ? contents.sha : await blobSha(contents, algorithm);
  return { path, mode: '100644', type: 'blob', sha };
}

export async function updateTreeWithChanges(
  tree: Map<string, TreeNode>,
  changes: Changes,
  algorithm: HashAlgorithm
): Promise<{ entries: TreeEntry[]; sha: string }> {
  const newTree =
    (await updateTree(tree, toTreeChanges(changes), [], algorithm)) ??
    new Map();
  return {
    entries: treeToEntries(newTree),
    sha: await treeSha(newTree, algorithm),
  };
}

export function treeToEntries(tree: Map<string, TreeNode>): TreeEntry[] {
  return [...tree.values()].flatMap(x =>
    x.children ? [x.entry, ...treeToEntries(x.children)] : [x.entry]
  );
}

async function updateTree(
  tree: Map<string, TreeNode>,
  changedTree: TreeChanges,
  path: string[],
  algorithm: HashAlgorithm
): Promise<Map<string, TreeNode> | undefined> {
  const newTree = new Map(tree);
  for (const [key, value] of changedTree) {
    if (value === 'delete') {
      newTree.delete(key);
    } else if (value instanceof Map) {
      const existingChildren = newTree.get(key)?.children ?? new Map();
      const children = await updateTree(
        existingChildren,
        value,
        path.concat(key),
        algorithm
      );
      if (children === undefined) {
        newTree.delete(key);
        continue;
      }
      const entry = await createTreeNodeEntry(
        path.concat(key).join('/'),
        children,
        algorithm
      );
      newTree.set(key, { entry, children });
    } else {
      const entry = await createBlobNodeEntry(
        path.concat(key).join('/'),
        value,
        algorithm
      );
      newTree.set(key, { entry });
    }
  }
  if (newTree.size === 0) {
    return undefined;
  }
  return newTree;
}

export function treeEntriesToTreeNodes(
  entries: TreeEntry[]
): Map<string, TreeNode> {
  const root = new Map<string, TreeNode>();
  const getChildrenAtPath = (parts: string[]) => {
    if (parts.length === 0) {
      return root;
    }
    let node: TreeNode | undefined = root.get(parts[0]);
    for (const part of parts.slice(1)) {
      if (!node) return undefined;
      if (!node.children) return undefined;
      node = node.children.get(part);
    }
    return node?.children;
  };
  for (const entry of entries) {
    const split = entry.path.split('/');
    const children = getChildrenAtPath(split.slice(0, -1));
    if (children) {
      children.set(split[split.length - 1], {
        entry,
        children: entry.type === 'tree' ? new Map() : undefined,
      });
    }
  }
  return root;
}
