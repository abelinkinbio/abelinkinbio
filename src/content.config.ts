import { defineCollection, z } from 'astro:content';

// ─── Blog: Long-form writing ───────────────────────────────
const blog = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    description: z.string(),
    // Optional. A missing date does not drop the post. List pages sort
    // undated posts after dated ones (treated as oldest) and break ties by title.
    date: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    // Cover or hero for link previews. Site path or absolute URL.
    // Pages without one use public/og.png.
    image: z.string().optional(),
    draft: z.boolean().default(false),
    // Optional. Lower numbers appear first on the home Field Notes
    // list and /blog. Posts without order fall back to newest-date.
    order: z.number().int().positive().optional(),
  }),
});

// ─── Lived In: Restaurant & café reviews ────────────────────
// The "city" field is inferred from the folder structure
// (lisbon/, dc/, atx/) so you don't need to type it manually.
const livedin = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    emoji: z.string().default('📍'),
    category: z.enum([
      'dinner', 'date-nite', 'late-nite', 'coffee',
      'breakfast', 'lunch', 'drinks', 'delivery', 'misc',
    ]).default('misc'),
    coordinates: z.object({
      lat: z.number(),
      lng: z.number(),
    }).optional(),
    googleMaps: z.string().url().optional(),
    appleMaps: z.string().url().optional(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});

// ─── Playground: Project dashboard ──────────────────────────
const playground = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    status: z.enum(['building', 'built', 'killed']).default('building'),
    pinned: z.boolean().default(false),
    url: z.string().url().optional(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
  }),
});


// ─── Library: Books Abe has read ────────────────────────────
// Seeded from the "What I'm Reading" Field Note. Notes, quotes,
// ratings, and visual-summary slides are optional and omitted
// until Abe adds them. Do not invent those fields.
const library = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    author: z.string(),
    status: z.enum(['read', 'reading']).default('read'),
    // Provenance. "what-im-reading" = listed in the Jan 2025 post.
    source: z.string().optional(),
    rating: z.number().min(1).max(5).optional(),
    started: z.coerce.date().optional(),
    finished: z.coerce.date().optional(),
    isbn: z.string().optional(),
    cover: z.string().optional(),
    // Site paths or later R2 URLs for a BookNote-style carousel.
    slides: z.array(z.string()).default([]),
    tags: z.array(z.string()).default([]),
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
  }),
});

// ─── Planner: Have a day spots ──────────────────────────────
// Not the lived-in collection. /livedin never queries this, so
// these spots are not cards, map pins, or filter counts.
// /livedin/wellness is an unlisted share page over this data.
// Academia Life Club and Amplify are the Santos branches;
// Abe has not confirmed that choice. price_eur stays null when
// the venue does not publish a price.
const dayPass = z.object({
  available: z.boolean(),
  price_eur: z.number().nullable(),
  includes: z.string(),
  source_url: z.string(),
  checked: z.string(),
}).strict();

const dropInClass = z.object({
  available: z.boolean().nullable(),
  price_eur: z.number().nullable(),
  includes: z.string().nullable(),
  source_url: z.string().nullable(),
}).strict();

const planner = defineCollection({
  type: 'data',
  schema: z.object({
    name: z.string(),
    category: z.literal('wellness'),
    subcategory: z.string(),
    address: z.string(),
    lat: z.number(),
    lng: z.number(),
    url: z.string(),
    day_pass: dayPass,
    class: dropInClass,
    hours: z.string(),
    notes: z.string(),
  }).strict(),
});

export const collections = { blog, livedin, playground, library, planner };
