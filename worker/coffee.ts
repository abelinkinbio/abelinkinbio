import {
  EMPTY_STATUS,
  coffeeUpstream,
  coerceHeatmap,
  coerceStatus,
  emptyHeatmap,
  heatmapYear,
} from '../src/lib/coffee-log.ts';

const MAX_BODY = 65_536;

export type CoffeeEnv = {
  COFFEE_API_URL?: string;
  /** Access service token for the coffee Worker. Worker secrets, never vars. */
  COFFEE_ACCESS_CLIENT_ID?: string;
  COFFEE_ACCESS_CLIENT_SECRET?: string;
};

// The coffee Worker sits behind Cloudflare Access (service auth). This route is
// the only caller: browsers hit /api/coffee/* on this origin, and the token
// stays server-side. Both secrets must be set or neither header is sent.
export function accessHeaders(env: CoffeeEnv): Record<string, string> {
  const id = env.COFFEE_ACCESS_CLIENT_ID?.trim();
  const secret = env.COFFEE_ACCESS_CLIENT_SECRET?.trim();
  if (!id || !secret) return {};
  return { 'CF-Access-Client-Id': id, 'CF-Access-Client-Secret': secret };
}

// Same-origin reads for the header status and the homepage heatmap.
// Set COFFEE_API_URL to the coffee Worker's public origin (no path) to
// proxy live JSON. Leave it unset until that Worker exists: these routes
// answer with an empty status and a zero heatmap, and the site still builds.
// A service binding can replace this fetch once the Worker is deployed.
// Do not add the binding before then — a binding to a missing service fails publish.
export async function readCoffee(
  request: Request,
  env: CoffeeEnv,
  url: URL,
  deps: { now?: number; fetch?: typeof fetch } = {},
): Promise<Response> {
  if (request.method !== 'GET') return json({ error: 'get only' }, 405);

  const now = deps.now ?? Date.now();
  const payload = await fetchUpstream(env, url, deps.fetch ?? fetch, now);

  if (url.pathname === '/api/coffee/status') {
    return json(coerceStatus(payload, now) ?? EMPTY_STATUS);
  }

  const year = heatmapYear(url.searchParams.get('year'), now);
  return json(coerceHeatmap(payload, year) ?? emptyHeatmap(year));
}

async function fetchUpstream(
  env: CoffeeEnv,
  url: URL,
  fetchImpl: typeof fetch,
  now: number,
): Promise<unknown> {
  const base = typeof env.COFFEE_API_URL === 'string' ? env.COFFEE_API_URL : undefined;
  const search = url.pathname === '/api/coffee/heatmap'
    ? `?year=${heatmapYear(url.searchParams.get('year'), now)}`
    : '';
  const target = coffeeUpstream(base, url.pathname, search);
  if (!target) return null;

  let resolved: URL;
  try {
    resolved = new URL(target);
  } catch {
    return null;
  }
  if (resolved.origin === url.origin) return null;

  try {
    const response = await fetchImpl(resolved.href, {
      method: 'GET',
      headers: { accept: 'application/json', ...accessHeaders(env) },
      redirect: 'manual',
      signal: AbortSignal.timeout(4_000),
    });
    if (response.status !== 200) return null;
    const declared = Number(response.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > MAX_BODY) return null;
    const text = await response.text();
    if (text.length > MAX_BODY) return null;
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      'cache-control': status === 200 ? 'public, max-age=30' : 'no-store',
    },
  });
}
