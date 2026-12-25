/** Each model's path (as asked for) and a short code for what's in it, worked out as the site is built (see `vite.config.ts`). Empty while developing. */
declare const __MODEL_VERSIONS__: Record<string, string>;

/**
 * Models keep their file names when they're remade, so a browser could go on using an old copy with
 * new code. This adds the version to a model's address, which changes whenever the model does.
 */
export function versioned(url: string, versions: Record<string, string> = __MODEL_VERSIONS__): string {
  const version = Object.hasOwn(versions, url) ? versions[url] : undefined;
  return version ? `${url}?v=${version}` : url;
}
