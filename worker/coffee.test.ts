import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  COFFEE_EXPLAINER_HREF,
  coerceDay,
  heatmapYear,
  renderHeatmap,
  statusView,
} from '../src/lib/coffee-log.ts';
import { accessHeaders, readCoffee } from './coffee.ts';

const NOW = Date.UTC(2026, 5, 15, 12, 0, 0);

function get(pathname: string, env: { COFFEE_API_URL?: string } = {}, fetchImpl?: typeof fetch) {
  const url = new URL(pathname, 'https://abelinkinbio.com');
  return readCoffee(new Request(url), env, url, { now: NOW, fetch: fetchImpl ?? (async () => {
    throw new Error('fetch should not run');
  }) });
}

test('status without an upstream is not caffeinated', async () => {
  const response = await get('/api/coffee/status');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'public, max-age=30');
  assert.deepEqual(await response.json(), {
    caffeinated: false,
    expiresAt: null,
    lastCoffeeAt: null,
  });
});

test('heatmap without an upstream is an empty year', async () => {
  const response = await get('/api/coffee/heatmap?year=2026');
  assert.deepEqual(await response.json(), { year: 2026, days: [] });
});

test('a bad year falls back to the current UTC year', async () => {
  assert.equal(heatmapYear('nope', NOW), 2026);
  assert.equal(heatmapYear('1999', NOW), 2026);
  const response = await get('/api/coffee/heatmap?year=1999');
  assert.deepEqual(await response.json(), { year: 2026, days: [] });
});

test('writes are refused', async () => {
  const url = new URL('https://abelinkinbio.com/api/coffee/status');
  const response = await readCoffee(new Request(url, { method: 'POST' }), {}, url, { now: NOW });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('upstream status is proxied and normalized', async () => {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    calls.push({ url: String(input), init });
    return Response.json({
      expiresAt: NOW + 47 * 60_000,
      lastCoffeeAt: new Date(NOW - 30 * 60_000).toISOString(),
    });
  };
  const response = await get('/api/coffee/status', { COFFEE_API_URL: 'https://coffee.example.com/ignored' }, fetchImpl);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://coffee.example.com/api/coffee/status');
  assert.equal((calls[0].init?.headers as { accept: string }).accept, 'application/json');
  assert.equal(calls[0].init?.redirect, 'manual');
  const body = await response.json() as { caffeinated: boolean; expiresAt: number; lastCoffeeAt: number };
  assert.equal(body.caffeinated, true);
  assert.equal(body.expiresAt, NOW + 47 * 60_000);
  assert.equal(statusView(body, NOW).text, 'caffeinated · 47m left');
});

test('a dead upstream degrades to empty data', async () => {
  const fetchImpl: typeof fetch = async () => new Response('nope', { status: 502 });
  const status = await get('/api/coffee/status', { COFFEE_API_URL: 'https://coffee.example.com' }, fetchImpl);
  assert.equal((await status.json() as { caffeinated: boolean }).caffeinated, false);

  const heatmap = await get('/api/coffee/heatmap', { COFFEE_API_URL: 'https://coffee.example.com' }, fetchImpl);
  assert.deepEqual(await heatmap.json(), { year: 2026, days: [] });
});

test('same-origin and credentialed URLs are not fetched', async () => {
  let called = false;
  const fetchImpl: typeof fetch = async () => {
    called = true;
    return Response.json({});
  };
  await get('/api/coffee/status', { COFFEE_API_URL: 'https://abelinkinbio.com' }, fetchImpl);
  await get('/api/coffee/status', { COFFEE_API_URL: 'https://user:pass@coffee.example.com' }, fetchImpl);
  await get('/api/coffee/status', { COFFEE_API_URL: 'not a url' }, fetchImpl);
  await get('/api/coffee/status', { COFFEE_API_URL: '   ' }, fetchImpl);
  assert.equal(called, false);
});

test('heatmap days are filtered and the grid counts a streak', async () => {
  const calls: string[] = [];
  const fetchImpl: typeof fetch = async (input) => {
    calls.push(String(input));
    return Response.json({
      days: [
        { d: '2026-02-14', n: 1 },
        { d: '2026-02-15', n: 4 },
        { d: '2026-02-16', n: 2 },
        { d: '2026-02-31', n: 9 },
        { d: '2025-12-31', n: 8 },
        { d: '<script>', n: 1 },
      ],
    });
  };
  const response = await get('/api/coffee/heatmap?year=2026&extra=1', { COFFEE_API_URL: 'http://127.0.0.1:9' }, fetchImpl);
  assert.equal(calls[0], 'http://127.0.0.1:9/api/coffee/heatmap?year=2026');
  const body = await response.json() as { days: { d: string; n: number }[] };
  assert.deepEqual(body.days.map((day) => day.d), ['2026-02-14', '2026-02-15', '2026-02-16']);
  const view = renderHeatmap(2026, body.days);
  assert.equal(view.total, 7);
  assert.equal(view.streak, 3);
  assert.equal(view.best, '4 · 02-15');
  assert.equal(view.svg.includes('<script>'), false);
  assert.equal((view.svg.match(/<rect /g) || []).length, 365);
});

test('status copy covers the quiet empty and aged states', () => {
  assert.equal(statusView(null, NOW).text, 'not caffeinated');
  assert.equal(statusView({ expiresAt: null, lastCoffeeAt: null }, NOW).state, 'no');
  assert.equal(statusView({ expiresAt: NOW - 1000, lastCoffeeAt: NOW - 3 * 3_600_000 }, NOW).text, 'not caffeinated · 3h ago');
  assert.equal(statusView({ expiresAt: NOW - 1000, lastCoffeeAt: NOW - 2 * 86_400_000 }, NOW).text, 'not caffeinated · 2d ago');
  assert.equal(coerceDay({ d: '2026-02-31', n: 1 }), null);
});

test('the status links at the explainer', () => {
  assert.equal(COFFEE_EXPLAINER_HREF, '/blog/is-abe-caffeinated');
});

test('an empty year still draws every day', () => {
  const view = renderHeatmap(2024, []);
  assert.equal(view.total, 0);
  assert.equal(view.streak, 0);
  assert.equal(view.best, '–');
  assert.equal((view.svg.match(/<rect /g) || []).length, 366);
  assert.match(view.legend, /less/);
  assert.match(view.legend, /more/);
});

test('upstream fetch carries the Access service token when both secrets are set', async () => {
  let seen: Headers | undefined;
  const env = {
    COFFEE_API_URL: 'https://coffee.example.workers.dev',
    COFFEE_ACCESS_CLIENT_ID: 'id.access',
    COFFEE_ACCESS_CLIENT_SECRET: 'shh',
  };
  const response = await get('/api/coffee/status', env, async (_input, init) => {
    seen = new Headers(init?.headers);
    return Response.json({ caffeinated: true, expiresAt: NOW + 1, lastCoffeeAt: NOW - 1 });
  });
  assert.equal(seen?.get('cf-access-client-id'), 'id.access');
  assert.equal(seen?.get('cf-access-client-secret'), 'shh');
  assert.equal(((await response.json()) as { caffeinated: boolean }).caffeinated, true);
});

test('no Access headers when the token is missing or half set', async () => {
  assert.deepEqual(accessHeaders({}), {});
  assert.deepEqual(accessHeaders({ COFFEE_ACCESS_CLIENT_ID: 'id.access' }), {});
  assert.deepEqual(accessHeaders({ COFFEE_ACCESS_CLIENT_SECRET: 'shh' }), {});
  let seen: Headers | undefined;
  await get('/api/coffee/status', { COFFEE_API_URL: 'https://coffee.example.workers.dev' }, async (_i, init) => {
    seen = new Headers(init?.headers);
    return Response.json({});
  });
  assert.equal(seen?.has('cf-access-client-id'), false);
});

test('an Access block (403) falls back to the empty status', async () => {
  const response = await get('/api/coffee/status', { COFFEE_API_URL: 'https://coffee.example.workers.dev' },
    async () => new Response('forbidden', { status: 403 }));
  assert.deepEqual(await response.json(), { caffeinated: false, expiresAt: null, lastCoffeeAt: null });
});
