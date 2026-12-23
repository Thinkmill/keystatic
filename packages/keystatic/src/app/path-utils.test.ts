import { expect, test, vi } from 'vitest';
import type { Config } from '../config';
import { text } from '../form/fields/text';
import { date } from '../form/fields/date';
import { collectionReader } from '../reader/generic';
import {
  getCollectionFormat,
  getCollectionItemPath,
  getCollectionPath,
  getFieldSlug,
  getSlugFromState,
  getSlugGlobForCollection,
  pathPrefixFromState,
} from './path-utils';

vi.mock('#field-ui/text', () => ({}));
vi.mock('#field-ui/date', () => ({}));

function config(
  path: 'posts/*' | 'posts/**' | 'posts/*/*' | 'posts/*/*/*/',
  pathFields?: string[]
): Config {
  return {
    storage: { kind: 'local' },
    collections: {
      posts: {
        label: 'Posts',
        schema: {
          title: text({ label: 'Title', validation: { length: { max: 5 } } }),
          locale: text({ label: 'Locale' }),
          date: date({ label: 'Date' }),
        },
        slugField: 'title',
        pathFields,
        path,
      },
    },
  };
}

test('directory fields preserve index layout and follow configured order', () => {
  const names = ['locale', 'date'];
  const cfg = config('posts/*/*/*/', names);
  expect(getCollectionPath(cfg, 'posts')).toBe('posts');
  expect(getCollectionFormat(cfg, 'posts').dataLocation).toBe('index');
  const slug = getSlugFromState(cfg.collections!.posts, {
    title: 'hello',
    date: '2025-01-02',
    locale: 'fr',
  });
  expect(getCollectionItemPath(cfg, 'posts', slug)).toBe(
    'posts/fr/2025-01-02/hello'
  );
});

test('rejects missing directory values and mismatched wildcards', () => {
  for (const locale of [null, '', '  ', 'en/us', 123]) {
    expect(pathPrefixFromState(['locale'], { locale })).toBeUndefined();
  }
  expect(() =>
    getCollectionPath(config('posts/*', ['locale']), 'posts')
  ).toThrow(/pathFields/);
});

test('recursive slugs without directory fields stay intact', () => {
  expect(getSlugGlobForCollection(config('posts/*'), 'posts')).toBe('*');
  expect(getSlugGlobForCollection(config('posts/**'), 'posts')).toBe('**');
  expect(getFieldSlug(undefined, 'fr/hello')).toBe('fr/hello');
});

test('reader lists only matching entries and validates the leaf slug', async () => {
  const reader = collectionReader('posts', config('posts/*/*', ['locale']), {
    async readdir(path) {
      return path === 'posts/'
        ? [
            { name: 'fr', kind: 'directory' },
            { name: 'other.yaml', kind: 'file' },
          ]
        : [{ name: 'hello.yaml', kind: 'file' }];
    },
    async fileExists() {
      return false;
    },
    async readFile(path) {
      expect(path).toBe('posts/fr/hello.yaml');
      return new TextEncoder().encode('locale: fr');
    },
  });
  expect(await reader.list()).toEqual(['fr/hello']);
  expect(await reader.read('fr/extra/hello')).toBeNull();
  expect(await reader.read('hello')).toBeNull();
  expect(await reader.read('fr/hello')).toMatchObject({ locale: 'fr' });
});
