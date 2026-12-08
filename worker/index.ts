// The Pullman Live web server (a Cloudflare Worker).
// It serves the map's files, and passes Pullman Transit's live feeds through
// at /api/…, because browsers aren't allowed to read the feeds directly.
// Each feed is cached for a few seconds, so however many people have the map
// open, Pullman Transit's server is asked at most about once per cache period.

interface Env {
  ASSETS: Fetcher;
}

interface Feed { url: string; cacheSeconds: number; type: string; accept?: string }

const BUS_FEED = 'application/x-protobuf';

/** Our path → the outside feed, and how long a copy may be reused. */
const FEEDS: Record<string, Feed> = {
  '/api/vehicles': { url: 'https://pullmanbusbeacon.com/gtfs-rt/vehiclepositions', cacheSeconds: 5, type: BUS_FEED },
  '/api/tripupdates': { url: 'https://pullmanbusbeacon.com/gtfs-rt/tripupdates', cacheSeconds: 10, type: BUS_FEED },
  '/api/alerts': { url: 'https://pullmanbusbeacon.com/gtfs-rt/alerts', cacheSeconds: 60, type: BUS_FEED },
  // The latest readings at the Pullman–Moscow airport weather station (National Weather Service).
  '/api/weather': {
    url: 'https://api.weather.gov/stations/KPUW/observations?limit=6',
    cacheSeconds: 600,
    type: 'application/geo+json',
    accept: 'application/geo+json',
  },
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
  feed: Feed,
): Promise<Response> {
  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });
  const cache = caches.default;
  const key = new Request(new URL(path, request.url).toString());
  const cached = await cache.match(key);
  if (cached) return cached;

  let upstream: Response;
  try {
    // The weather service asks every app to name itself in this header.
    upstream = await fetch(feed.url, {
      headers: { 'user-agent': 'PullmanLive/0.1 (unofficial community map)', ...(feed.accept && { accept: feed.accept }) },
    });
  } catch {
    return new Response('Feed unreachable', { status: 502 });
  }
  if (!upstream.ok) return new Response('Feed unavailable', { status: 502 });

  const response = new Response(await upstream.arrayBuffer(), {
    headers: {
      'content-type': feed.type,
      'cache-control': `public, max-age=${feed.cacheSeconds}`,
    },
  });
  ctx.waitUntil(cache.put(key, response.clone()));
  return response;
}
