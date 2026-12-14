import { useMemo } from 'react';
import {
  getLeafSlugField,
  getSlugFields,
  getSlugGlobForCollection,
} from './path-utils';
import { useSlugsInCollection } from './useSlugsInCollection';
import { SlugFieldInfo } from '../form/fields/text/path-slug-context';
import { useConfig } from './shell/context';
import { getSlugFromState } from './utils';

export function useSlugFieldInfo(
  collection: string,
  slugToExclude?: string,
  state?: Record<string, unknown>
): SlugFieldInfo {
  const config = useConfig();
  const allSlugs = useSlugsInCollection(collection);
  const collectionConfig = config.collections![collection];
  const slugFields = getSlugFields(collectionConfig);

  // with multiple slug fields, the leaf slug only has to be unique among
  // entries that have the same values for the other slug fields
  let prefix: string | undefined;
  if (slugFields.length > 1 && state) {
    try {
      const fullSlug = getSlugFromState(collectionConfig, state);
      prefix = fullSlug.slice(0, fullSlug.lastIndexOf('/') + 1);
    } catch {}
  }

  return useMemo((): SlugFieldInfo => {
    const slugs = new Set<string>();
    for (const slug of allSlugs) {
      if (slug === slugToExclude) continue;
      if (slugFields.length > 1) {
        if (prefix === undefined || !slug.startsWith(prefix)) continue;
        slugs.add(slug.slice(prefix.length));
      } else {
        slugs.add(slug);
      }
    }
    return {
      field: getLeafSlugField(collectionConfig),
      slugs,
      glob:
        slugFields.length > 1
          ? '*'
          : getSlugGlobForCollection(config, collection),
    };
  }, [
    allSlugs,
    collection,
    collectionConfig,
    config,
    prefix,
    slugFields.length,
    slugToExclude,
  ]);
}
