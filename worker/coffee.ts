import {
  EMPTY_STATUS,
  coffeeUpstream,
  coerceHeatmap,
  coerceStatus,
  emptyHeatmap,
  heatmapYear,
} from '../src/lib/coffee-log.ts';

const MAX_BODY = 65_536;

type CoffeeBindings = Partial<
  Pick<Env, 'COFFEE_API_URL' | 'COFFEE_ACCESS_CLIENT_ID' | 'COFFEE_ACCESS_CLIENT_SECRET'>
>;

// The coffee Worker sits behind Cloudflare Access (service auth). This route is
// the only caller: browsers hit /api/coffee/* on this origin, and the token
// stays server-side. Both secrets must be set or neither header is sent.
export function accessHeaders(env: CoffeeBindings): Record<string, string> {
  const id = env.COFFEE_ACCESS_CLIENT_ID?.trim();
  const secret = env.COFFEE_ACCESS_CLIENT_SECRET?.trim();
  if (!id || !secret) return {};
  return { 'CF-Access-Client-Id': id, 'CF-Access-Client-Secret': secret };
}

export async function readCoffee(
  request: Request,
  env: CoffeeBindings,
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
  env: CoffeeBindings,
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
