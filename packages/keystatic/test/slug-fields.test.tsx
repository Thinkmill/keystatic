/** @vitest-environment node */
import { collection, config, Config, fields } from '../src';
import { createReader, Entry } from '../src/reader';
import {
  getCollectionItemPath,
  getCollectionItemSlugSuffix,
  getCollectionPath,
  getEntriesInCollectionWithTreeKey,
  getSlugFromState,
} from '../src/app/utils';
import { treeEntriesToTreeNodes } from '../src/app/trees';
import { serializeProps } from '../src/form/serialize-props';
import { expect, test } from 'vitest';
import { testdir } from './test-utils';

const blogSchema = {
  locale: fields.slug({ name: { label: 'Locale' } }),
  title: fields.slug({ name: { label: 'Title' } }),
  summary: fields.text({ label: 'Summary' }),
};

function makeConfig(path: `${string}/*/*` | `${string}/*/*/`) {
  return makeTypedConfig(path) as unknown as Config;
}

function makeTypedConfig(path: `${string}/*/*` | `${string}/*/*/`) {
  return config({
    storage: { kind: 'local' },
    collections: {
      blog: collection({
        label: 'Blog',
        path,
        slugFields: ['locale', 'title'],
        schema: blogSchema,
      }),
    },
  });
}

(() => {
  // the reader types every slug field as a plain string
  const entry: { locale: string; title: string; summary: string } = {} as Entry<
    ReturnType<typeof makeTypedConfig>['collections']['blog']
  >;
  console.log(entry);
})();

test('paths are built from each slug segment', () => {
  const outer = makeConfig('content/blog/*/*');
  expect(getCollectionPath(outer, 'blog')).toBe('content/blog');
  expect(getCollectionItemSlugSuffix(outer, 'blog')).toBe('');
  expect(getCollectionItemPath(outer, 'blog', 'en/hello-world')).toBe(
    'content/blog/en/hello-world'
  );
  const index = makeConfig('content/blog/*/*/');
  expect(getCollectionItemPath(index, 'blog', 'fr/bonjour')).toBe(
    'content/blog/fr/bonjour'
  );
});

test('the slug is made of every slug field in order', () => {
  const localConfig = makeConfig('content/blog/*/*');
  expect(
    getSlugFromState(localConfig.collections!.blog, {
      locale: { name: 'English', slug: 'en' },
      title: { name: 'Hello world', slug: 'hello-world' },
      summary: '',
    })
  ).toBe('en/hello-world');
});

test('serializing leaves the slug segments out of the data file', () => {
  const localConfig = makeConfig('content/blog/*/*');
  const { value } = serializeProps(
    {
      locale: { name: 'English', slug: 'en' },
      title: { name: 'Hello world', slug: 'hello-world' },
      summary: 'Hi',
    },
    fields.object(localConfig.collections!.blog.schema),
    ['locale', 'title'],
    'en/hello-world',
    true
  );
  expect(value).toEqual({
    locale: 'English',
    title: 'Hello world',
    summary: 'Hi',
  });
});

test('the reader lists and reads entries at the right depth', async () => {
  const dir = await testdir({
    'content/blog/en/hello-world.yaml':
      'locale: English\ntitle: Hello world\nsummary: Hi\n',
    'content/blog/fr/bonjour.yaml':
      'locale: Français\ntitle: Bonjour\nsummary: Salut\n',
    // too shallow and too deep, so not entries
    'content/blog/stray.yaml': 'locale: x\ntitle: y\nsummary: z\n',
    'content/blog/en/nested/deep.yaml': 'locale: x\ntitle: y\nsummary: z\n',
  });
  const reader = createReader(dir, makeTypedConfig('content/blog/*/*'));
  expect((await reader.collections.blog.list()).sort()).toEqual([
    'en/hello-world',
    'fr/bonjour',
  ]);
  expect(await reader.collections.blog.read('fr/bonjour')).toEqual({
    locale: 'Français',
    title: 'Bonjour',
    summary: 'Salut',
  });
  expect(await reader.collections.blog.read('fr')).toBeNull();
  expect(await reader.collections.blog.read('en/nested/deep')).toBeNull();
  expect(await reader.collections.blog.read('en/../fr/bonjour')).toBeNull();
});

test('the reader works with index files', async () => {
  const dir = await testdir({
    'content/blog/en/hello-world/index.yaml':
      'locale: English\ntitle: Hello world\nsummary: Hi\n',
    'content/blog/en/no-index/other.yaml': '',
  });
  const reader = createReader(dir, makeTypedConfig('content/blog/*/*/'));
  expect(await reader.collections.blog.list()).toEqual(['en/hello-world']);
  expect(await reader.collections.blog.all()).toEqual([
    {
      slug: 'en/hello-world',
      entry: { locale: 'English', title: 'Hello world', summary: 'Hi' },
    },
  ]);
});

test('the editor finds entries in the git tree', () => {
  const localConfig = makeConfig('content/blog/*/*');
  const blob = (path: string) => ({
    path,
    mode: '100644',
    type: 'blob' as const,
    sha: path.length.toString(16).padStart(40, '0'),
  });
  const tree = (path: string) => ({
    path,
    mode: '040000',
    type: 'tree' as const,
    sha: '1'.repeat(40),
  });
  const entries = treeEntriesToTreeNodes([
    tree('content'),
    tree('content/blog'),
    tree('content/blog/en'),
    blob('content/blog/en/hello-world.yaml'),
    blob('content/blog/en/second.yaml'),
    tree('content/blog/fr'),
    blob('content/blog/fr/bonjour.yaml'),
    blob('content/blog/stray.yaml'),
  ]);
  const found = getEntriesInCollectionWithTreeKey(localConfig, 'blog', entries);
  expect(found.map(x => x.slug).sort()).toEqual([
    'en/hello-world',
    'en/second',
    'fr/bonjour',
  ]);
});

test('the path must have one * segment per slug field', () => {
  const badConfig = config({
    storage: { kind: 'local' },
    collections: {
      blog: collection({
        label: 'Blog',
        path: 'content/blog/*',
        slugFields: ['locale', 'title'],
        schema: blogSchema,
      }),
    },
  });
  expect(() =>
    getCollectionPath(badConfig as unknown as Config, 'blog')
  ).toThrow('one * segment for each field in slugFields');
  const doubleStar = config({
    storage: { kind: 'local' },
    collections: {
      blog: collection({
        label: 'Blog',
        path: 'content/blog/**/*',
        slugFields: ['locale', 'title'],
        schema: blogSchema,
      }),
    },
  });
  expect(() =>
    getCollectionPath(doubleStar as unknown as Config, 'blog')
  ).toThrow('cannot include /**/');
});

test('a single slugField keeps working as before', async () => {
  const dir = await testdir({
    'posts/first.yaml': 'title: First\n',
  });
  const reader = createReader(
    dir,
    config({
      storage: { kind: 'local' },
      collections: {
        posts: collection({
          label: 'Posts',
          path: 'posts/*',
          slugField: 'title',
          schema: { title: fields.slug({ name: { label: 'Title' } }) },
        }),
      },
    })
  );
  expect(await reader.collections.posts.list()).toEqual(['first']);
  expect(await reader.collections.posts.read('first')).toEqual({
    title: 'First',
  });
});
