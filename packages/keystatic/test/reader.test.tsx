/** @vitest-environment node */
import path from 'path';
import { component, fields, collection, config } from '../src';
import { EntryWithResolvedLinkedFiles, createReader } from '../src/reader';
import { testdir } from './test-utils';
import { expect, test } from 'vitest';
// this whole thing is so the tests run with NODE_OPTIONS=--experimental-vm-modules and without it
import { pkgDir } from '#dir';

const localConfig = config({
  storage: {
    kind: 'github',
    repo: { owner: 'Thinkmill', name: 'keystatic-test-repo' },
  },
  collections: {
    posts: collection({
      label: 'Posts',
      slugField: 'title',
      schema: {
        title: fields.slug({ name: { label: 'Title' } }),
        publishDate: fields.date({
          label: 'Publish Date',
        }),
        heroImage: fields.image({ label: 'Hero Image' }),
        content: fields.document({
          label: 'Content',
          formatting: true,
          dividers: true,
          links: true,
          componentBlocks: {
            image: component({
              label: 'Image',
              preview: function Preview() {
                return null;
              },
              schema: {
                image: fields.image({ label: 'Image' }),
                alt: fields.text({ label: 'Alt text', multiline: true }),
              },
            }),
          },
        }),

        authors: fields.array(
          fields.object({
            name: fields.text({ label: 'Name' }),
            bio: fields.document({
              label: 'Bio',
              formatting: true,
              dividers: true,
              links: true,
            }),
          }),
          { label: 'Authors', itemLabel: props => props.fields.name.value }
        ),
      },
    }),
    other: collection({
      label: 'Other',
      path: 'other/*',
      slugField: 'slug',
      schema: {
        slug: fields.text({ label: 'Slug' }),
        date: fields.date({ label: 'Date' }),
        integer: fields.integer({ label: 'Integer' }),
        number: fields.number({ label: 'Number' }),
        text: fields.text({ label: 'Text' }),
        anotherText: fields.text({ label: 'Another Text' }),
      },
    }),
  },
});

type Post = EntryWithResolvedLinkedFiles<
  (typeof localConfig)['collections']['posts']
>;

(() => {
  const post: {
    title: string;
    publishDate: string | null;
    heroImage: any;
    content: any;
    authors: readonly { name: string; bio: any }[];
  } = {} as any as Post;
  console.log(post);
})();

test('list', async () => {
  const reader = createReader(path.join(pkgDir, 'test-data'), localConfig);
  const result = await reader.collections.posts.list();
  expect(result).toMatchInlineSnapshot(`
    [
      "2023-is-finally-here",
    ]
  `);
});

test('read', async () => {
  const reader = createReader(path.join(pkgDir, 'test-data'), localConfig);
  const result = await reader.collections.posts.read('2023-is-finally-here');
  expect(result).toMatchInlineSnapshot(`
    {
      "authors": [
        {
          "bio": [Function],
          "name": "Dan",
        },
      ],
      "content": [Function],
      "heroImage": "heroImage.png",
      "publishDate": null,
      "title": "oh my there is dark mode, thank god Joss",
    }
  `);
  const content = await result!.content();
  expect(content).toMatchInlineSnapshot(`
    [
      {
        "children": [
          {
            "text": "Cool, and things are direct to GitHub?",
          },
        ],
        "textAlign": undefined,
        "type": "paragraph",
      },
      {
        "alt": "",
        "children": [
          {
            "text": "",
          },
        ],
        "src": "blank.png",
        "title": "",
        "type": "image",
      },
      {
        "children": [
          {
            "text": "",
          },
        ],
        "type": "paragraph",
      },
    ]
  `);
});

test('read deep', async () => {
  const reader = createReader(path.join(pkgDir, 'test-data'), localConfig);
  const result = await reader.collections.posts.read('2023-is-finally-here', {
    resolveLinkedFiles: true,
  });
  expect(result).toMatchInlineSnapshot(`
    {
      "authors": [
        {
          "bio": [
            {
              "children": [
                {
                  "text": "Dan Cousens",
                },
              ],
              "textAlign": undefined,
              "type": "paragraph",
            },
          ],
          "name": "Dan",
        },
      ],
      "content": [
        {
          "children": [
            {
              "text": "Cool, and things are direct to GitHub?",
            },
          ],
          "textAlign": undefined,
          "type": "paragraph",
        },
        {
          "alt": "",
          "children": [
            {
              "text": "",
            },
          ],
          "src": "blank.png",
          "title": "",
          "type": "image",
        },
        {
          "children": [
            {
              "text": "",
            },
          ],
          "type": "paragraph",
        },
      ],
      "heroImage": "heroImage.png",
      "publishDate": null,
      "title": "oh my there is dark mode, thank god Joss",
    }
  `);
});

test('read all shallow', async () => {
  const reader = createReader(path.join(pkgDir, 'test-data'), localConfig);
  const result = await reader.collections.posts.all();
  expect(result).toMatchInlineSnapshot(`
    [
      {
        "entry": {
          "authors": [
            {
              "bio": [Function],
              "name": "Dan",
            },
          ],
          "content": [Function],
          "heroImage": "heroImage.png",
          "publishDate": null,
          "title": "oh my there is dark mode, thank god Joss",
        },
        "slug": "2023-is-finally-here",
      },
    ]
  `);
});

test('read all deep', async () => {
  const reader = createReader(path.join(pkgDir, 'test-data'), localConfig);
  const result = await reader.collections.posts.all({
    resolveLinkedFiles: true,
  });
  expect(result).toMatchInlineSnapshot(`
    [
      {
        "entry": {
          "authors": [
            {
              "bio": [
                {
                  "children": [
                    {
                      "text": "Dan Cousens",
                    },
                  ],
                  "textAlign": undefined,
                  "type": "paragraph",
                },
              ],
              "name": "Dan",
            },
          ],
          "content": [
            {
              "children": [
                {
                  "text": "Cool, and things are direct to GitHub?",
                },
              ],
              "textAlign": undefined,
              "type": "paragraph",
            },
            {
              "alt": "",
              "children": [
                {
                  "text": "",
                },
              ],
              "src": "blank.png",
              "title": "",
              "type": "image",
            },
            {
              "children": [
                {
                  "text": "",
                },
              ],
              "type": "paragraph",
            },
          ],
          "heroImage": "heroImage.png",
          "publishDate": null,
          "title": "oh my there is dark mode, thank god Joss",
        },
        "slug": "2023-is-finally-here",
      },
    ]
  `);
});

test('errors', async () => {
  const reader = createReader(path.join(pkgDir, 'test-data'), localConfig);
  await expect(reader.collections.other.read('invalid')).rejects
    .toMatchInlineSnapshot(`
    [Error: Invalid data for "invalid" in collection "other":
    date: Date is not a valid date
    integer: Must be a number
    number: Must be a number
    text: Must be a string]
  `);
});

test('list and all with a path after the wildcard', async () => {
  const schema = { title: fields.slug({ name: { label: 'Title' } }) };
  const dir = await testdir({
    'packages/button/docs/index.json': JSON.stringify({ title: 'Button' }),
    'packages/button/package.json': '{}',
    'packages/no-docs/package.json': '{}',
    'data/button/meta.json': JSON.stringify({ title: 'Button' }),
    'data/no-meta/other.json': '{}',
    'data/stray.json': '{}',
    'nested/forms/button/docs/index.json': JSON.stringify({ title: 'Button' }),
    'nested/forms/docs/index.json': JSON.stringify({ title: 'Forms' }),
  });
  const reader = createReader(
    dir,
    config({
      storage: { kind: 'local' },
      collections: {
        index: collection({
          label: 'Index',
          path: 'packages/*/docs/',
          slugField: 'title',
          format: 'json',
          schema,
        }),
        outer: collection({
          label: 'Outer',
          path: 'data/*/meta',
          slugField: 'title',
          format: 'json',
          schema,
        }),
        nested: collection({
          label: 'Nested',
          path: 'nested/**/docs/',
          slugField: 'title',
          format: 'json',
          schema,
        }),
      },
    })
  );
  expect(await reader.collections.index.list()).toEqual(['button']);
  expect(await reader.collections.index.all()).toEqual([
    { slug: 'button', entry: { title: 'Button' } },
  ]);
  expect(await reader.collections.outer.list()).toEqual(['button']);
  expect((await reader.collections.nested.list()).sort()).toEqual([
    'forms',
    'forms/button',
  ]);
});
