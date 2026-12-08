# Development

Static Astro site (`output: "static"` in `astro.config.mjs`). `npm run deploy` runs `astro build && wrangler deploy`. Cloudflare Workers serves `./dist` as assets (`wrangler.jsonc`, Worker name `abelinkinbio`, `not_found_handling: "404-page"`). `worker/index.ts` handles `POST /api/livedin/recommend` plus public coffee reads `GET /api/coffee/status` and `GET /api/coffee/heatmap` (`assets.run_worker_first` is `/api/*`). `astro build` writes `.cache/livedin-catalog.json` from the lived-in collection; the worker bundles that file, so build before `wrangler dev` or `wrangler deploy`. `askModel` sends that Workers AI call through AI Gateway `livedin` (create that gateway first; only id `default` is auto-created), including on the `previews` AI binding. That call sets `gateway.skipCache` and `rejectIfBusy` on the `env.AI.run` options object.

`wrangler.jsonc` sets `COFFEE_API_URL` to `https://is-abe-caffeinated.abraham-carryl.workers.dev` (origin only, no credentials). `/api/coffee/status` and `/api/coffee/heatmap` proxy that origin. It is not a service binding. With the var unset, status is `{ caffeinated: false, expiresAt: null, lastCoffeeAt: null }` and the heatmap is `{ year, days: [] }`.

The coffee Worker is behind Cloudflare Access (service auth). `worker/coffee.ts` sends `CF-Access-Client-Id` and `CF-Access-Client-Secret` from the Worker secrets `COFFEE_ACCESS_CLIENT_ID` and `COFFEE_ACCESS_CLIENT_SECRET` (set with `wrangler secret put`, never in `vars`). Browsers only call the same-origin `/api/coffee/*` routes, so the token never reaches the page. If either secret is missing no header is sent; once Access is enforced the routes then answer the empty status. Preview builds do not inherit these secrets.

`src/styles/blueprint.css` is the only theme (cream paper, blue grid, black accents). No dark mode.

## Commands

```bash
npm install
npm run dev       # astro dev
npm run build     # astro build
npm run preview   # astro preview
npm run deploy    # astro build && wrangler deploy
npm test          # lived-in recommend filtering and coffee reads
npm run build && npx wrangler dev --local   # no login; ask bar uses the fallback pick
npm run build && npx wrangler dev          # after wrangler login, calls Workers AI
```

Wrangler is a devDependency. Log in once with `npx wrangler login`, then `npm run deploy`. The configured site URL is `https://abelinkinbio.com`.

## Pages

| Route | Source |
| --- | --- |
| `/` | `src/pages/index.astro` |
| `/bio` | `src/pages/bio.astro` |
| `/playground` | `src/pages/playground/index.astro` |
| `/blog` | `src/pages/blog/index.astro` |
| `/blog/[slug]` | `src/pages/blog/[slug].astro` |
| `/blog/what-im-reading` | `src/pages/blog/what-im-reading/index.astro` |
| `/blog/what-im-reading/[slug]` | `src/pages/blog/what-im-reading/[slug].astro` |
| `/livedin` | `src/pages/livedin/index.astro` |
| `/livedin/wellness` | `src/pages/livedin/wellness.astro` |
| `POST /api/livedin/recommend` | `worker/index.ts` |
| `GET /api/coffee/status` | `worker/coffee.ts` |
| `GET /api/coffee/heatmap` | `worker/coffee.ts` |
| `/404` | `src/pages/404.astro` |

`src/layouts/BaseLayout.astro` wraps every page (nav: Home, Bio, Playground, Field Notes, City Guides) and emits the canonical link plus Open Graph and Twitter card tags. Home also uses `src/components/Globe.astro` and `src/components/Mascot.astro` (a pixel cat runs in at the bottom of the page, waves, and leaves, once per load). `src/components/CoffeeStatus.astro` sits under the `@abelinkinbio` handle on every page and links to `/blog/is-abe-caffeinated`. Hover swaps the words to "how this works" and shows a small arrow. That post renders `src/components/CoffeeHeatmap.astro` above the note. The favicon is `public/favicon.svg`. Link previews use a page's cover image when it has one, and `public/og.png` (1200×630) otherwise.

`/bio` is the markup in `src/pages/bio.astro`. There is no bio collection. `src/data/talks-and-press.json` holds profile links and talks and press (title, event or outlet, date when known, URL). Nothing imports that file. It is not rendered or linked.

`/livedin` has tabs for Lisbon, D.C., and ATX, a Leaflet map (OpenStreetMap tiles), and review cards. There are no `/livedin/[city]` routes and no per-review pages. The Lisbon spots list pins a Have a day card first. It is not a review, has no map pin, and opens a coming-soon dialog. The ask bar (`src/components/LivedInAsk.astro`) sits under the page title and above the map. It posts the text they typed, the browser's local time, and the active city tab. A city or neighborhood in the text (Lisbon areas, Lisbon, D.C., ATX, Austin) overrides the tab, and a time in the text such as midnight overrides the clock. `too far` stays in that city. Playground entries are cards; there are no per-project pages.

## Content

Schemas live in `src/content.config.ts`. `draft: true` is omitted from every page (default `false`). Blog posts render their markdown body. A library entry renders its body when it has one. Playground and city-guide markdown bodies are not rendered.

**Blog** — `src/content/blog/<slug>.md` becomes `/blog/<slug>`. `what-im-reading` is served by `src/pages/blog/what-im-reading/index.astro` instead of `[slug].astro`.

- `title`, `description` (required)
- `date`: optional. A missing date stays on the list and, after `order`, sorts as oldest
- `order`: optional positive integer. `sortBlogPosts` in `src/lib/posts.ts` puts those posts first (low to high), then newest `date`, then title. Home Field Notes and `/blog` use that sort. `my-first-coffee-setup.md` is `order: 1` and has no date
- `tags`: string array, default `[]`
- `image`: optional cover. A site path (`/images/a.png`) or an absolute URL. Link previews use `public/og.png` when it is omitted
- `draft`: boolean, default `false`

**Playground** — `src/content/playground/<name>.md`. The homepage shows at most two non-draft entries with `pinned: true`.

- `title`, `description`, `date` (required)
- `status`: `building` (default), `built`, or `killed`
- `pinned`: boolean, default `false`
- `url`: optional link on the card
- `tags`: string array, default `[]`
- `draft`: boolean, default `false`

**Lived in** — `src/content/livedin/<city>/<place>.md`. `<city>` has to be `lisbon`, `dc`, or `atx`. City ids, names, search names, and globe coordinates live in `src/cities.ts`. A file in another folder is not shown.

- `title`, `description`, `date` (required)
- `emoji`: string, default `📍`
- `category`: `dinner`, `date-nite`, `late-nite`, `coffee`, `breakfast`, `lunch`, `drinks`, `delivery`, or `misc` (default)
- `coordinates`: optional `{ lat, lng }`, used only to drop the map pin
- `googleMaps`, `appleMaps`: optional place URLs. Without one, that link is a name-plus-city search
- `tags`: string array, default `[]`. Not rendered on the page. The ask catalog sends them
- `draft`: boolean, default `false`

**Library** — `src/content/library/<slug>.md` becomes `/blog/what-im-reading/<slug>`. The shelf page lists `read` books as spines and covers, and `reading` books on a line.

- `title`, `author` (required)
- `status`: `read` (default) or `reading`
- `source`: optional (`what-im-reading` marks the January 2025 list)
- `finished`: optional date
- `cover`: optional
- `slides`: string array, default `[]`. The book page shows the visual-summary carousel only when this list is non-empty. An empty list renders nothing
- `tags`: string array, default `[]`
- `draft`: boolean, default `false`

**Have a day** — `src/content/planner/<city>/<place>.json`. Data for the future planner. `/livedin` does not load this collection, so these spots are not cards, pins, or category counts. `category` is `wellness`. `price_eur` stays null when no official price is stored. Academia Life Club and Amplify are the Santos branches; Abe has not confirmed that choice.

`/livedin/wellness` is an unlisted share page for the Lisbon entries. It is not linked from the nav or `/livedin`. `src/lib/seo.ts` is the shared noindex list: `/playground`, `/livedin`, `/livedin/wellness`, `/blog/is-abe-caffeinated`, and `/blog/first-mechanical-keyboard`. Those pages get a `noindex` robots meta and are left out of the sitemap. `public/robots.txt` allows crawling and points at `https://abelinkinbio.com/sitemap-index.xml`. The sitemap lists the other pages. There is no RSS feed. Card titles drop a trailing Santos suffix; the stored names are unchanged.
