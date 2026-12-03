/**
 * Heatly API proxy (Cloudflare Pages Function for /api/*).
 * Browsers can't call emodul.eu directly (CORS), so requests go through here.
 * It only ever talks to emodul.eu/api/v1 and stores nothing.
 */

const UPSTREAM = 'https://emodul.eu/api/v1/';
const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'DELETE']);
const FORWARD_HEADERS = ['authorization', 'content-type', 'accept'];

export const onRequest: PagesFunction = async ({ request }) => {
  if (!ALLOWED_METHODS.has(request.method)) {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  const url = new URL(request.url);
  const path = url.pathname.slice('/api/'.length);
  // Only plain relative API paths: no "..", no protocol tricks.
  if (!path || path.includes('..') || path.includes('//') || /^[a-z]+:/i.test(path)) {
    return Response.json({ error: 'Bad path' }, { status: 400 });
  }

  const target = new URL(path + url.search, UPSTREAM);
  if (!target.href.startsWith(UPSTREAM)) {
    return Response.json({ error: 'Bad path' }, { status: 400 });
  }

  const headers = new Headers();
  for (const name of FORWARD_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  let upstream: Response;
  try {
    upstream = await fetch(target.href, {
      method: request.method,
      headers,
      body: request.method === 'GET' || request.method === 'DELETE' ? undefined : await request.arrayBuffer(),
      redirect: 'manual',
    });
  } catch {
    return Response.json({ error: 'eModul is not reachable' }, { status: 502 });
  }

  const out = new Headers();
  const type = upstream.headers.get('content-type');
  if (type) out.set('content-type', type);
  out.set('cache-control', 'no-store');
  return new Response(upstream.body, { status: upstream.status, headers: out });
};
