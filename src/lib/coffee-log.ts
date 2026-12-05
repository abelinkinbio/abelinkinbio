// Shared coffee-log shapes for the header status, the explainer heatmap,
// and the public read routes. Live numbers come from the coffee Worker.
// Until that Worker exists, callers use the empty values.

/** Field Note that explains the dot. */
export const COFFEE_EXPLAINER_HREF = '/blog/is-abe-caffeinated';

export const COFFEE_LEVELS = ['#EDE8DF', '#c7dcf7', '#8dbaf2', '#5a9bef', '#3B82F6'] as const;
export const COFFEE_CELL = 11;
export const COFFEE_GAP = 3;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const YEAR_MIN = 2000;
const YEAR_MAX = 2100;

export type CoffeeStatus = {
  caffeinated: boolean;
  /** Unix ms when the current cup stops counting, or null. */
  expiresAt: number | null;
  /** Unix ms of the last cup that counts, or null. */
  lastCoffeeAt: number | null;
};

export type CoffeeDay = { d: string; n: number };

export type CoffeeHeatmap = { year: number; days: CoffeeDay[] };

export type HeatmapView = {
  svg: string;
  legend: string;
  label: string;
  total: number;
  streak: number;
  best: string;
};

export const EMPTY_STATUS: CoffeeStatus = {
  caffeinated: false,
  expiresAt: null,
  lastCoffeeAt: null,
};

export function emptyHeatmap(year: number): CoffeeHeatmap {
  return { year, days: [] };
}

export function heatmapYear(raw: string | null, now = Date.now()): number {
  const fallback = new Date(now).getUTCFullYear();
  if (!raw || !/^\d{4}$/.test(raw)) return fallback;
  const year = Number(raw);
  if (!Number.isInteger(year) || year < YEAR_MIN || year > YEAR_MAX) return fallback;
  return year;
}

/** Origin only. Credentials in the URL are rejected. Path and query are ignored. */
export function coffeeUpstream(base: string | undefined, pathname: string, search: string): string | null {
  const trimmed = base?.trim();
  if (!trimmed) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.username || url.password) return null;
  return `${url.origin}${pathname}${search}`;
}

export function coerceStatus(input: unknown, now: number): CoffeeStatus | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const rec = input as Record<string, unknown>;
  const expiresAt = epochMillis(rec.expiresAt);
  const lastCoffeeAt = epochMillis(rec.lastCoffeeAt);
  if (expiresAt === undefined || lastCoffeeAt === undefined) return null;
  return {
    caffeinated: expiresAt !== null && now < expiresAt,
    expiresAt,
    lastCoffeeAt,
  };
}

export function coerceDay(input: unknown): CoffeeDay | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const rec = input as Record<string, unknown>;
  if (typeof rec.d !== 'string' || !DATE.test(rec.d)) return null;
  const parsed = Date.parse(`${rec.d}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return null;
  if (new Date(parsed).toISOString().slice(0, 10) !== rec.d) return null;
  const n = typeof rec.n === 'number' ? rec.n : typeof rec.n === 'string' ? Number(rec.n) : NaN;
  if (!Number.isFinite(n) || n < 0) return null;
  return { d: rec.d, n: Math.min(99, Math.floor(n)) };
}

export function coerceHeatmap(input: unknown, year: number): CoffeeHeatmap | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const daysRaw = (input as { days?: unknown }).days;
  if (!Array.isArray(daysRaw)) return null;
  const prefix = `${year}-`;
  const days: CoffeeDay[] = [];
  for (const item of daysRaw) {
    const day = coerceDay(item);
    if (day && day.d.startsWith(prefix)) days.push(day);
  }
  return { year, days };
}

export function statusView(input: unknown, now: number): { state: 'yes' | 'no'; text: string } {
  const status = coerceStatus(input, now);
  if (!status) return { state: 'no', text: 'not caffeinated' };
  if (status.expiresAt !== null && now < status.expiresAt) {
    const mins = Math.max(1, Math.ceil((status.expiresAt - now) / 60_000));
    return { state: 'yes', text: `caffeinated · ${mins}m left` };
  }
  if (status.lastCoffeeAt !== null && status.lastCoffeeAt <= now) {
    return { state: 'no', text: `not caffeinated · ${ago(now - status.lastCoffeeAt)}` };
  }
  return { state: 'no', text: 'not caffeinated' };
}

export function coffeeLevel(count: number): number {
  if (count <= 0) return 0;
  if (count >= 4) return 4;
  return count;
}

export function renderHeatmap(year: number, days: CoffeeDay[]): HeatmapView {
  const safeYear = Number.isInteger(year) && year >= YEAR_MIN && year <= YEAR_MAX
    ? year
    : new Date().getUTCFullYear();
  const counts = new Map<string, number>();
  const prefix = `${safeYear}-`;
  for (const day of days) {
    if (!day.d.startsWith(prefix) || !Number.isFinite(day.n)) continue;
    const n = Math.max(0, Math.min(99, Math.floor(day.n)));
    counts.set(day.d, (counts.get(day.d) ?? 0) + n);
  }

  const jan1 = Date.UTC(safeYear, 0, 1);
  const lead = (new Date(jan1).getUTCDay() + 6) % 7;
  const totalDays = Math.round((Date.UTC(safeYear + 1, 0, 1) - jan1) / 86_400_000);
  const weeks = Math.ceil((lead + totalDays) / 7);
  const w = weeks * (COFFEE_CELL + COFFEE_GAP);
  const h = 7 * (COFFEE_CELL + COFFEE_GAP);
  let svg = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;
  for (let i = 0; i < totalDays; i++) {
    const date = new Date(jan1 + i * 86_400_000).toISOString().slice(0, 10);
    const n = counts.get(date) ?? 0;
    const col = Math.floor((lead + i) / 7);
    const row = (lead + i) % 7;
    const fill = COFFEE_LEVELS[coffeeLevel(n)] ?? COFFEE_LEVELS[0];
    svg += `<rect x="${col * (COFFEE_CELL + COFFEE_GAP)}" y="${row * (COFFEE_CELL + COFFEE_GAP)}" width="${COFFEE_CELL}" height="${COFFEE_CELL}" rx="2" fill="${fill}"><title>${date}: ${n} coffee${n === 1 ? '' : 's'}</title></rect>`;
  }
  svg += '</svg>';

  const legend = `<span>less</span>${COFFEE_LEVELS.map((color) => `<span class="coffee-swatch" style="background:${color}"></span>`).join('')}<span>more</span>`;

  const active = [...counts.entries()].filter(([, n]) => n > 0).sort(([a], [b]) => a.localeCompare(b));
  let streak = 0;
  let run = 0;
  let previous = 0;
  let bestCount = 0;
  let bestDate = '';
  for (const [date, n] of active) {
    const t = Date.parse(`${date}T00:00:00Z`);
    run = previous && t - previous === 86_400_000 ? run + 1 : 1;
    streak = Math.max(streak, run);
    previous = t;
    if (n > bestCount) {
      bestCount = n;
      bestDate = date;
    }
  }
  const total = [...counts.values()].reduce((sum, n) => sum + n, 0);
  const label = total === 0
    ? `Coffee heatmap for ${safeYear}, no coffees logged yet`
    : `Coffee heatmap for ${safeYear}, ${total} coffee${total === 1 ? '' : 's'}`;

  return {
    svg,
    legend,
    label,
    total,
    streak,
    best: bestDate ? `${bestCount} · ${bestDate.slice(5)}` : '–',
  };
}

/** null means absent. undefined means the field was present but unusable. */
function epochMillis(value: unknown): number | null | undefined {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (value > 0 && value < 1e11) return Math.round(value * 1000);
    return value;
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function ago(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.round(minutes / 60)}h ago`;
  return `${Math.round(minutes / 1440)}d ago`;
}
