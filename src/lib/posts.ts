import type { CollectionEntry } from 'astro:content';

// Ordered posts first (low to high), then newest date, then title.
export function sortBlogPosts(
  posts: CollectionEntry<'blog'>[],
): CollectionEntry<'blog'>[] {
  return [...posts].sort((a, b) => {
    const ao = a.data.order ?? Number.POSITIVE_INFINITY;
    const bo = b.data.order ?? Number.POSITIVE_INFINITY;
    if (ao !== bo) return ao - bo;
    return (
      (b.data.date?.getTime() ?? 0) - (a.data.date?.getTime() ?? 0) ||
      a.data.title.localeCompare(b.data.title)
    );
  });
}
