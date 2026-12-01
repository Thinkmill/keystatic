/**
 * Parses the "Deployed App URL" value from the setup form. Returns `null` when
 * the value isn't an absolute http(s) URL that can be used as a base for the
 * GitHub App URLs.
 */
export function parseDeployedAppURL(value: string): URL | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}
