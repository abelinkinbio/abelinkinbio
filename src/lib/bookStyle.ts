/** Deterministic Blueprint palettes for typographic spines and covers. */
export type BookPalette = {
  bg: string;
  fg: string;
  accent: string;
};

const palettes: BookPalette[] = [
  { bg: 'var(--color-bg)', fg: 'var(--color-text)', accent: 'var(--color-interactive)' },
  { bg: 'var(--color-bg-alt)', fg: 'var(--color-text)', accent: 'var(--color-purple)' },
  { bg: '#E8F0F8', fg: 'var(--color-text)', accent: 'var(--color-interactive)' },
  { bg: 'var(--color-text)', fg: 'var(--color-bg)', accent: 'var(--color-grid)' },
  { bg: 'var(--color-interactive)', fg: '#F5F0E8', accent: 'var(--color-bg)' },
];

export function bookPalette(title: string): BookPalette {
  let h = 0;
  for (const c of title) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return palettes[h % palettes.length];
}

export function spineWidth(title: string): number {
  return Math.min(56, Math.max(36, 28 + title.length * 0.55));
}

export function bookSlug(id: string): string {
  return id.replace(/\.md$/, '');
}

/** Canonical URL of the "What I'm Reading" post the shelf now lives on. */
export const READING_POST_PATH = '/blog/what-im-reading';

/** Original January 2025 list order, so the shelf matches the post it replaces. */
export const WHAT_IM_READING_ORDER = [
  'ego-is-the-enemy',
  'the-inner-game-of-tennis',
  'the-psychology-of-money',
  'hidden-potential',
  'dune',
  'playing-to-win',
  'ghost-in-the-wires',
  '50-inventions-that-shaped-the-modern-economy',
  'the-making-of-prince-of-persia',
  'the-originals',
  'inspired',
  'crossing-the-chasm',
  'measure-what-matters',
  'creativity-inc',
  'the-lean-startup',
  'the-innovators-dilemma',
  'how-google-works',
  'the-high-growth-handbook',
  'the-hard-thing-about-hard-things',
  'the-obstacle-is-the-way',
  'no-rules-rules',
  'sandworm',
  'nuclear-war-a-scenario',
] as const;

/** Currently reading, in the order Abe named them. */
export const READING_NOW_ORDER = [
  'tracers-in-the-dark',
  'the-courage-to-be-disliked',
] as const;

const readingOrder = new Map<string, number>(
  WHAT_IM_READING_ORDER.map((slug, i) => [slug, i]),
);

const readingNowOrder = new Map<string, number>(
  READING_NOW_ORDER.map((slug, i) => [slug, i]),
);

function sortBySlugMap<T extends { id: string }>(books: T[], order: Map<string, number>): T[] {
  return [...books].sort((a, b) => {
    const ia = order.get(bookSlug(a.id));
    const ib = order.get(bookSlug(b.id));
    if (ia === undefined && ib === undefined) {
      return bookSlug(a.id).localeCompare(bookSlug(b.id));
    }
    if (ia === undefined) return 1;
    if (ib === undefined) return -1;
    return ia - ib;
  });
}

export function bookPath(id: string): string {
  return `${READING_POST_PATH}/${bookSlug(id)}`;
}

export function sortByReadingList<T extends { id: string }>(books: T[]): T[] {
  return sortBySlugMap(books, readingOrder);
}

export function sortByReadingNow<T extends { id: string }>(books: T[]): T[] {
  return sortBySlugMap(books, readingNowOrder);
}
