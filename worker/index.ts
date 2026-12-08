// The Pullman Live web server (a Cloudflare Worker).
// It serves the map's files, and passes Pullman Transit's live bus feed through
// at /api/vehicles, because browsers aren't allowed to read the feed directly.
// The feed is cached for a few seconds, so however many people have the map
// open, Pullman Transit's server is asked at most about once every 5 seconds.

interface Env {
  ASSETS: Fetcher;
}

const FEED_URL = 'https://pullmanbusbeacon.com/gtfs-rt/vehiclepositions';
const CACHE_SECONDS = 5;

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/vehicles') return liveVehicles(request, ctx);
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;

async function liveVehicles(request: Request, ctx: ExecutionContext): Promise<Response> {
  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });
  const cache = caches.default;
  const key = new Request(new URL('/api/vehicles', request.url).toString());
  const cached = await cache.match(key);
  if (cached) return cached;

  let upstream: Response;
  try {
    upstream = await fetch(FEED_URL, { headers: { 'user-agent': 'PullmanLive/0.1 (unofficial community map)' } });
  } catch {
    return new Response('Bus feed unreachable', { status: 502 });
  }
  if (!upstream.ok) return new Response('Bus feed unavailable', { status: 502 });

  const response = new Response(await upstream.arrayBuffer(), {
    headers: {
      'content-type': 'application/x-protobuf',
      'cache-control': `public, max-age=${CACHE_SECONDS}`,
    },
  });
  ctx.waitUntil(cache.put(key, response.clone()));
  return response;
}
