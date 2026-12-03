/** @vitest-environment node */
import { TreeEntry } from '../src/app/trees';
import { readToDirEntries } from '../src/api/read-local';
import { localModeApiHandler } from '../src/api/api-node';
import { testdir } from './test-utils';
import { expect, test } from 'vitest';

function short(output: TreeEntry[]) {
  const obj = Object.fromEntries(output.map(o => [o.path, o.type]));
  if (Object.keys(obj).length !== output.length) {
    throw new Error('duplicate key');
  }
  return obj;
}

test('basic', async () => {
  const dir = await testdir({
    '.gitignore': 'dist',
    'something/dist/other.js': '',
    'something/something.js': '',
    'a/b/c.md': '',
    'b.js': '',
    'a.js': '',
  });
  const entries = await readToDirEntries(dir);
  expect(entries.every(entry => /^[a-f0-9]{64}$/.test(entry.sha))).toBe(true);
  expect(short(entries)).toMatchInlineSnapshot(`
    {
      ".gitignore": "blob",
      "a": "tree",
      "a.js": "blob",
      "a/b": "tree",
      "a/b/c.md": "blob",
      "b.js": "blob",
      "something": "tree",
      "something/something.js": "blob",
    }
  `);
});

test('with a negation', async () => {
  const dir = await testdir({
    '.gitignore': 'dist',
    'something/.gitignore': '!dist',
    'something/dist/other.js': '',
    'something/something.js': '',
    'a/b/c.md': '',
    'b.js': '',
    'a.js': '',
  });
  expect(short(await readToDirEntries(dir))).toMatchInlineSnapshot(`
    {
      ".gitignore": "blob",
      "a": "tree",
      "a.js": "blob",
      "a/b": "tree",
      "a/b/c.md": "blob",
      "b.js": "blob",
      "something": "tree",
      "something/.gitignore": "blob",
      "something/something.js": "blob",
    }
  `);
});

test('the local tree provides SHA-256 IDs that the blob endpoint accepts', async () => {
  const dir = await testdir({ 'posts/example.yaml': 'a' });
  const handler = localModeApiHandler(
    {
      storage: { kind: 'local' },
      singletons: {
        example: { label: 'Example', path: 'posts/example', schema: {} },
      },
    },
    dir
  );
  const request = new Request('http://localhost', {
    headers: { 'no-cors': '1' },
  });
  const tree = await handler(request, ['tree']);
  expect(tree.status).toBe(200);
  const entries = JSON.parse(tree.body as string) as TreeEntry[];
  const sha =
    'eb337bcee2061c5313c9a1392116b6c76039e9e30d71467ae359b36277e17dc7';
  expect(entries.find(entry => entry.path === 'posts/example.yaml')?.sha).toBe(
    sha
  );
  const blob = await handler(request, ['blob', sha, 'posts', 'example.yaml']);
  expect(blob.status).toBe(200);
  expect(blob.body).toEqual(Buffer.from('a'));
});

test('symlinks are ignored', async () => {
  const dir = await testdir({
    other: { kind: 'symlink', path: 'something/other' },
    'something/other.js': '',
  });
  expect(short(await readToDirEntries(dir))).toMatchInlineSnapshot(`
    {
      "something": "tree",
      "something/other.js": "blob",
    }
  `);
});

test('.git is ignored', async () => {
  const dir = await testdir({
    '.git/something': '',
    another: '',
  });
  expect(short(await readToDirEntries(dir))).toMatchInlineSnapshot(`
    {
      "another": "blob",
    }
  `);
});
