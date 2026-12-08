// The Pullman Live web server (a Cloudflare Worker).
// It serves the map's files, and passes Pullman Transit's live feeds through
// at /api/…, because browsers aren't allowed to read the feeds directly.
// Each feed is cached for a few seconds, so however many people have the map
// open, Pullman Transit's server is asked at most about once per cache period.

interface Env {
  ASSETS: Fetcher;
}

/** Our path → Pullman Transit's feed, and how long a copy may be reused. */
const FEEDS: Record<string, { url: string; cacheSeconds: number }> = {
  '/api/vehicles': { url: 'https://pullmanbusbeacon.com/gtfs-rt/vehiclepositions', cacheSeconds: 5 },
  '/api/tripupdates': { url: 'https://pullmanbusbeacon.com/gtfs-rt/tripupdates', cacheSeconds: 10 },
  '/api/alerts': { url: 'https://pullmanbusbeacon.com/gtfs-rt/alerts', cacheSeconds: 60 },
};

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const feed = FEEDS[url.pathname];
    if (feed) return liveFeed(request, ctx, url.pathname, feed);
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;

async function liveFeed(
  request: Request,
  ctx: ExecutionContext,
  path: string,
  feed: { url: string; cacheSeconds: number },
): Promise<Response> {
  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });
  const cache = caches.default;
  const key = new Request(new URL(path, request.url).toString());
  const cached = await cache.match(key);
  if (cached) return cached;

  let upstream: Response;
  try {
    upstream = await fetch(feed.url, { headers: { 'user-agent': 'PullmanLive/0.1 (unofficial community map)' } });
  } catch {
    return new Response('Bus feed unreachable', { status: 502 });
  }
  if (!upstream.ok) return new Response('Bus feed unavailable', { status: 502 });

  const response = new Response(await upstream.arrayBuffer(), {
    headers: {
      'content-type': 'application/x-protobuf',
      'cache-control': `public, max-age=${feed.cacheSeconds}`,
    },
  });
  ctx.waitUntil(cache.put(key, response.clone()));
  return response;
}
