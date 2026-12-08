// Pages that stay reachable by link but should not appear in Google.
// One list feeds both the robots meta and the sitemap filter.
const NOINDEX_EXACT = new Set([
  '/playground/',
  '/livedin/',
  '/livedin/wellness/',
  '/blog/is-abe-caffeinated/',
  '/blog/first-mechanical-keyboard/',
]);

export function isNoindexPath(pathname: string): boolean {
  const path = pathname.split('?')[0]?.split('#')[0] ?? pathname;
  const p = path.endsWith('/') ? path : `${path}/`;
  return NOINDEX_EXACT.has(p);
}
