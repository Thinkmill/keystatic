import { Collection, Config, Glob, Singleton } from '../config';
import {
  ComponentSchema,
  fields,
  ObjectField,
  SlugFormField,
  ValueForReading,
  ValueForReadingDeep,
} from '../form/api';
import {
  FormatInfo,
  getCollectionFormat,
  getCollectionItemPath,
  getCollectionPath,
  getDataFileExtension,
  getEntryDataFilepath,
  getSingletonFormat,
  getSingletonPath,
  getSlugFields,
  getSlugGlobForCollection,
  getSlugSegmentForField,
  isSlugShapeValid,
} from '../app/path-utils';
import { parseProps } from '../form/parse-props';
import { loadDataFile } from '../app/required-files';
import { getValueAtPropPath } from '../form/props-value';
import { ReadonlyPropPath } from '../form/fields/document/DocumentEditor/component-blocks/utils';
import { cache } from '#react-cache-in-react-server';
import { formatFormDataError } from '../form/error-formatting';

type EntryReaderOpts = { resolveLinkedFiles?: boolean };

// SlugField may be a union when a collection uses slugFields
type IsSlugFieldKey<Key, SlugField extends string> = string extends SlugField
  ? false
  : [Key] extends [SlugField]
  ? true
  : false;

type SlugFieldOfCollection<C> = C extends { slugField: infer S extends string }
  ? S
  : C extends { slugFields: readonly (infer S extends string)[] }
  ? S
  : never;

type ValueForReadingWithMode<
  Schema extends ComponentSchema,
  ResolveLinkedFiles extends boolean | undefined,
> = ResolveLinkedFiles extends true
  ? ValueForReadingDeep<Schema>
  : ValueForReading<Schema>;

type OptionalChain<
  T extends {} | undefined,
  Key extends keyof (T & {}),
> = T extends {} ? T[Key] : undefined;

export type Entry<
  CollectionOrSingleton extends Collection<any, any> | Singleton<any>,
> = CollectionOrSingleton extends Collection<infer Schema, any>
  ? CollectionEntry<Schema, SlugFieldOfCollection<CollectionOrSingleton>>
  : CollectionOrSingleton extends Singleton<infer Schema>
  ? SingletonEntry<Schema>
  : never;

export type EntryWithResolvedLinkedFiles<
  CollectionOrSingleton extends Collection<any, any> | Singleton<any>,
> = CollectionOrSingleton extends Collection<infer Schema, any>
  ? CollectionEntryWithResolvedLinkedFiles<
      Schema,
      SlugFieldOfCollection<CollectionOrSingleton>
    >
  : CollectionOrSingleton extends Singleton<infer Schema>
  ? SingletonEntryWithResolvedLinkedFiles<Schema>
  : never;

type CollectionEntryWithResolvedLinkedFiles<
  Schema extends Record<string, ComponentSchema>,
  SlugField extends string,
> = {
  [Key in keyof Schema]: IsSlugFieldKey<Key, SlugField> extends true
    ? Schema[Key] extends SlugFormField<
        any,
        any,
        any,
        infer SlugSerializedValue
      >
      ? SlugSerializedValue
      : ValueForReadingDeep<Schema[Key]>
    : ValueForReadingDeep<Schema[Key]>;
};

type CollectionEntry<
  Schema extends Record<string, ComponentSchema>,
  SlugField extends string,
> = {
  [Key in keyof Schema]: IsSlugFieldKey<Key, SlugField> extends true
    ? Schema[Key] extends SlugFormField<
        any,
        any,
        any,
        infer SlugSerializedValue
      >
      ? SlugSerializedValue
      : ValueForReading<Schema[Key]>
    : ValueForReading<Schema[Key]>;
};

type SingletonEntryWithResolvedLinkedFiles<
  Schema extends Record<string, ComponentSchema>,
> = ValueForReadingDeep<ObjectField<Schema>>;

type SingletonEntry<Schema extends Record<string, ComponentSchema>> =
  ValueForReading<ObjectField<Schema>>;

export type CollectionReader<
  Schema extends Record<string, ComponentSchema>,
  SlugField extends string,
> = {
  read: <Opts extends [opts?: EntryReaderOpts]>(
    slug: string,
    ...opts: Opts & [opts?: EntryReaderOpts]
  ) => Promise<
    | {
        [Key in keyof Schema]: IsSlugFieldKey<Key, SlugField> extends true
          ? Schema[Key] extends SlugFormField<
              any,
              any,
              any,
              infer SlugSerializedValue
            >
            ? SlugSerializedValue
            : ValueForReadingWithMode<
                Schema[Key],
                OptionalChain<Opts[0], 'resolveLinkedFiles'>
              >
          : ValueForReadingWithMode<
              Schema[Key],
              OptionalChain<Opts[0], 'resolveLinkedFiles'>
            >;
      }
    | null
  >;
  readOrThrow: <Opts extends [opts?: EntryReaderOpts]>(
    slug: string,
    ...opts: Opts & [opts?: EntryReaderOpts]
  ) => Promise<{
    [Key in keyof Schema]: IsSlugFieldKey<Key, SlugField> extends true
      ? Schema[Key] extends SlugFormField<
          any,
          any,
          any,
          infer SlugSerializedValue
        >
        ? SlugSerializedValue
        : ValueForReadingWithMode<
            Schema[Key],
            OptionalChain<Opts[0], 'resolveLinkedFiles'>
          >
      : ValueForReadingWithMode<
          Schema[Key],
          OptionalChain<Opts[0], 'resolveLinkedFiles'>
        >;
  }>;
  all: <Opts extends [opts?: EntryReaderOpts]>(
    ...opts: Opts & [opts?: EntryReaderOpts]
  ) => Promise<
    {
      slug: string;
      entry: {
        [Key in keyof Schema]: IsSlugFieldKey<Key, SlugField> extends true
          ? Schema[Key] extends SlugFormField<
              any,
              any,
              any,
              infer SlugSerializedValue
            >
            ? SlugSerializedValue
            : ValueForReadingWithMode<
                Schema[Key],
                OptionalChain<Opts[0], 'resolveLinkedFiles'>
              >
          : ValueForReadingWithMode<
              Schema[Key],
              OptionalChain<Opts[0], 'resolveLinkedFiles'>
            >;
      };
    }[]
  >;
  list: () => Promise<string[]>;
};

export type SingletonReader<Schema extends Record<string, ComponentSchema>> = {
  read: <Opts extends [opts?: EntryReaderOpts]>(
    ...opts: Opts & [opts?: EntryReaderOpts]
  ) => Promise<ValueForReadingWithMode<
    ObjectField<Schema>,
    OptionalChain<Opts[0], 'resolveLinkedFiles'>
  > | null>;
  readOrThrow: <Opts extends [opts?: EntryReaderOpts]>(
    ...opts: Opts & [opts?: EntryReaderOpts]
  ) => Promise<
    ValueForReadingWithMode<
      ObjectField<Schema>,
      OptionalChain<Opts[0], 'resolveLinkedFiles'>
    >
  >;
};

export type DirEntry = { name: string; kind: 'file' | 'directory' };

export type MinimalFs = {
  readFile(path: string): Promise<Uint8Array | null>;
  readdir(path: string): Promise<DirEntry[]>;
  fileExists(path: string): Promise<boolean>;
};

async function getEntriesAtDepth(
  parent: string,
  prefix: string,
  depth: number,
  fsReader: MinimalFs
): Promise<{ entry: DirEntry; name: string }[]> {
  return (
    await Promise.all(
      (await fsReader.readdir(parent)).map(async dirent => {
        const name = `${prefix}${dirent.name}`;
        if (depth === 1) {
          return [{ entry: dirent, name }];
        }
        if (dirent.kind !== 'directory') return [];
        return getEntriesAtDepth(
          `${parent}/${dirent.name}`,
          `${name}/`,
          depth - 1,
          fsReader
        );
      })
    )
  ).flat();
}

async function getAllEntries(
  parent: string,
  fsReader: MinimalFs
): Promise<{ entry: DirEntry; name: string }[]> {
  return (
    await Promise.all(
      (await fsReader.readdir(parent)).map(async dirent => {
        const name = `${parent}${dirent.name}`;
        const entry = { entry: dirent, name };
        if (dirent.kind === 'directory') {
          return [entry, ...(await getAllEntries(`${name}/`, fsReader))];
        }
        return entry;
      })
    )
  ).flat();
}

const listCollection = cache(async function listCollection(
  collectionPath: string,
  glob: Glob,
  formatInfo: FormatInfo,
  extension: string,
  fsReader: MinimalFs,
  slugFieldCount: number
) {
  const entries: { entry: DirEntry; name: string }[] =
    slugFieldCount > 1
      ? await getEntriesAtDepth(collectionPath, '', slugFieldCount, fsReader)
      : glob === '*'
      ? (await fsReader.readdir(collectionPath)).map(entry => ({
          entry,
          name: entry.name,
        }))
      : (await getAllEntries(`${collectionPath}/`, fsReader)).map(x => ({
          entry: x.entry,
          name: x.name.slice(collectionPath.length + 1),
        }));

  return (
    await Promise.all(
      entries.map(async x => {
        if (formatInfo.dataLocation === 'index') {
          if (x.entry.kind !== 'directory') return [];
          if (
            !(await fsReader.fileExists(
              getEntryDataFilepath(`${collectionPath}/${x.name}`, formatInfo)
            ))
          ) {
            return [];
          }
          return [x.name];
        } else {
          if (x.entry.kind !== 'file' || !x.name.endsWith(extension)) {
            return [];
          }
          return [x.name.slice(0, -extension.length)];
        }
      })
    )
  ).flat();
});

export function collectionReader(
  collection: string,
  config: Config,
  fsReader: MinimalFs
): CollectionReader<any, any> {
  const formatInfo = getCollectionFormat(config, collection);
  const collectionPath = getCollectionPath(config, collection);
  const collectionConfig = config.collections![collection];
  const schema = fields.object(collectionConfig.schema);
  const glob = getSlugGlobForCollection(config, collection);
  const slugFields = getSlugFields(collectionConfig);
  const extension = getDataFileExtension(formatInfo);

  const read: CollectionReader<any, any>['read'] = (slug, ...args) =>
    readItem(
      schema,
      formatInfo,
      getCollectionItemPath(config, collection, slug),
      args[0]?.resolveLinkedFiles,
      `"${slug}" in collection "${collection}"`,
      fsReader,
      slug,
      slugFields,
      glob
    );

  const list = () =>
    listCollection(
      collectionPath,
      glob,
      formatInfo,
      extension,
      fsReader,
      slugFields.length
    );

  return {
    read,
    readOrThrow: async (...args) => {
      const entry = await (read as any)(...args);
      if (entry === null) {
        throw new Error(
          `Entry "${args[0]}" not found in collection "${collection}"`
        );
      }
      return entry;
    },
    // TODO: this could drop the fs.stat call that list does for each item
    // since we just immediately read it
    all: async (...args) => {
      const slugs = await list();
      return (
        await Promise.all(
          slugs.map(async slug => {
            const entry = await read(slug, args[0]);
            if (entry === null) return [];
            return [{ slug, entry }];
          })
        )
      ).flat();
    },
    list,
  };
}

const readItem = cache(async function readItem(
  rootSchema: ComponentSchema,
  formatInfo: FormatInfo,
  itemDir: string,
  resolveLinkedFiles: boolean | undefined,
  debugReference: string,
  fsReader: MinimalFs,
  ...slugInfo:
    | [slug: undefined]
    | [slug: string, fields: readonly string[], glob: Glob]
) {
  if (typeof slugInfo[0] === 'string') {
    if (!isSlugShapeValid(slugInfo[1], slugInfo[2], slugInfo[0])) return null;
  }
  const dataFile = await fsReader.readFile(
    getEntryDataFilepath(itemDir, formatInfo)
  );
  if (dataFile === null) return null;

  const { loaded, extraFakeFile } = loadDataFile(dataFile, formatInfo);

  const contentFieldPathsToEagerlyResolve: ReadonlyPropPath[] | undefined =
    resolveLinkedFiles ? [] : undefined;
  let validated: any;
  try {
    validated = parseProps(
      rootSchema,
      loaded,
      [],
      [],
      (schema, value, path, pathWithArrayFieldSlugs) => {
        if (schema.formKind === 'asset' || schema.formKind === 'assets') {
          return schema.reader.parse(value);
        }
        if (schema.formKind === 'content') {
          contentFieldPathsToEagerlyResolve?.push(path);
          return async () => {
            let content: undefined | Uint8Array;
            const filename =
              pathWithArrayFieldSlugs.join('/') + schema.contentExtension;
            if (filename === extraFakeFile?.path) {
              content = extraFakeFile.contents;
            } else {
              content =
                (await fsReader.readFile(`${itemDir}/${filename}`)) ??
                undefined;
            }

            return schema.reader.parse(value, { content });
          };
        }
        if (path.length === 1 && slugInfo[0] !== undefined) {
          const [slug, slugFields, glob] = slugInfo;
          const segment =
            typeof path[0] === 'string'
              ? getSlugSegmentForField(slugFields, slug, path[0])
              : undefined;
          if (segment !== undefined) {
            if (schema.formKind !== 'slug') {
              throw new Error(`Slug field ${path[0]} is not a slug field`);
            }
            return schema.reader.parseWithSlug(value, {
              slug: segment,
              glob: slugFields.length > 1 ? '*' : glob,
            });
          }
        }
        return schema.reader.parse(value);
      },
      true
    );

    if (contentFieldPathsToEagerlyResolve?.length) {
      await Promise.all(
        contentFieldPathsToEagerlyResolve.map(async path => {
          const parentValue = getValueAtPropPath(
            validated,
            path.slice(0, -1)
          ) as any;
          const keyOnParent = path[path.length - 1];
          const originalValue = parentValue[keyOnParent];
          parentValue[keyOnParent] = await originalValue();
        })
      );
    }
  } catch (err) {
    const formatted = formatFormDataError(err);
    throw new Error(`Invalid data for ${debugReference}:\n${formatted}`);
  }

  return validated;
});

export function singletonReader(
  singleton: string,
  config: Config,
  fsReader: MinimalFs
): SingletonReader<any> {
  const formatInfo = getSingletonFormat(config, singleton);
  const singletonPath = getSingletonPath(config, singleton);
  const schema = fields.object(config.singletons![singleton].schema);
  const read: SingletonReader<any>['read'] = (...args) =>
    readItem(
      schema,
      formatInfo,
      singletonPath,
      args[0]?.resolveLinkedFiles,
      `singleton "${singleton}"`,
      fsReader,
      undefined
    );
  return {
    read,
    readOrThrow: async (...opts) => {
      const entry = await (read as any)(...opts);
      if (entry === null) {
        throw new Error(`Singleton "${singleton}" not found`);
      }
      return entry;
    },
  };
}

export type BaseReader<
  Collections extends {
    [key: string]: Collection<Record<string, ComponentSchema>, string>;
  },
  Singletons extends {
    [key: string]: Singleton<Record<string, ComponentSchema>>;
  },
> = {
  collections: {
    [Key in keyof Collections]: CollectionReader<
      Collections[Key]['schema'],
      SlugFieldOfCollection<Collections[Key]>
    >;
  };
  singletons: {
    [Key in keyof Singletons]: SingletonReader<Singletons[Key]['schema']>;
  };
  config: Config<Collections, Singletons>;
};
