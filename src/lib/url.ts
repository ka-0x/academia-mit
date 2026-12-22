/** Prefix a site-relative path with Astro's configured base path. */
export function withBase(path = '/'): string {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (clean === '/' && !base) return '/';
  return `${base}${clean}` || '/';
}

/** Remove the configured base path from a pathname (used for active nav links). */
export function stripBase(pathname: string): string {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  let path = pathname || '/';
  if (base && path.startsWith(base)) path = path.slice(base.length) || '/';
  if (!path.startsWith('/')) path = `/${path}`;
  return path;
}

export function isActivePath(current: string, href: string): boolean {
  if (href === '/') return current === '/';
  return current === href || current.startsWith(`${href}/`);
}

/** Absolute URL for OG images, canonical links and structured data. */
export function absoluteUrl(path: string, site: URL | string | undefined): string {
  if (/^https?:\/\//i.test(path)) return path;
  const origin = site ? new URL(site.toString()).origin : '';
  return `${origin}${withBase(path)}`;
}
