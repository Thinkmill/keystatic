import { useMemo } from 'react';
import { getSlugGlobForCollection, pathPrefixFromState } from './path-utils';
import { useSlugsInCollection } from './useSlugsInCollection';
import { SlugFieldInfo } from '../form/fields/text/path-slug-context';
import { useConfig } from './shell/context';

export function useSlugFieldInfo(
  collection: string,
  state: Record<string, unknown>,
  slugToExclude?: string
): SlugFieldInfo {
  const config = useConfig();
  const allSlugs = useSlugsInCollection(collection);

  const collectionConfig = config.collections![collection];
  const prefix = pathPrefixFromState(collectionConfig.pathFields, state) ?? '';
  return useMemo((): SlugFieldInfo => {
    const slugs = new Set<string>();
    for (const slug of allSlugs) {
      if (slug !== slugToExclude && slug.startsWith(prefix)) {
        slugs.add(slug.slice(prefix.length));
      }
    }
    return {
      field: collectionConfig.slugField,
      slugs,
      glob: collectionConfig.pathFields?.length
        ? '*'
        : getSlugGlobForCollection(config, collection),
    };
  }, [allSlugs, collection, config, collectionConfig, prefix, slugToExclude]);
}
