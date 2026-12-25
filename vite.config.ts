import { HttpsProxyAgent } from 'https-proxy-agent';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

// While developing, the browser can't read Pullman Transit's live feed
// directly (it doesn't allow other websites to), so Vite passes it through.
// If this computer reaches the internet through a proxy, use it too.
const outboundProxy = process.env.HTTPS_PROXY ?? process.env.https_proxy;
const feed = (path: string) => ({
  target: 'https://pullmanbusbeacon.com',
  changeOrigin: true,
  rewrite: () => path,
  ...(outboundProxy && { agent: new HttpsProxyAgent(outboundProxy) }),
});
const liveFeedProxy = {
  '/api/vehicles': feed('/gtfs-rt/vehiclepositions'),
  '/api/tripupdates': feed('/gtfs-rt/tripupdates'),
  '/api/alerts': feed('/gtfs-rt/alerts'),
  // Pullman's weather (the published site does this in worker/index.ts).
  '/api/weather': {
    target: 'https://api.weather.gov',
    changeOrigin: true,
    rewrite: () => '/stations/KPUW/observations?limit=6',
    headers: { 'user-agent': 'PullmanLive/0.1 (unofficial community map, development)', accept: 'application/geo+json' },
    ...(outboundProxy && { agent: new HttpsProxyAgent(outboundProxy) }),
  },
};

/** Lists every built file in build-files.json, so the offline helper (public/sw.js) can tell which stored ones are old. */
const listBuildFiles: Plugin = {
  name: 'list-build-files',
  generateBundle: {
    order: 'post',
    handler(_options, bundle) {
      const files = Object.keys(bundle).filter((file) => file.startsWith('assets/')).map((file) => `/${file}`);
      this.emitFile({ type: 'asset', fileName: 'build-files.json', source: JSON.stringify(files) });
    },
  },
};

export default defineConfig({
  // Some tests lay out the whole town, which takes a busy computer more than the usual 5 seconds.
  test: { testTimeout: 20_000 },
  base: './',
  plugins: [listBuildFiles],
  server: { proxy: liveFeedProxy },
  preview: { proxy: liveFeedProxy },
});
