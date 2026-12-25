import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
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

/** Every file in public/models, and a short code that changes whenever the file does (see src/modelVersions.ts). */
const modelVersions = Object.fromEntries(readdirSync('public/models', { recursive: true, withFileTypes: true })
  .filter((file) => file.isFile())
  .map((file) => `${file.parentPath}/${file.name}`.replaceAll('\\', '/').replace(/^public\//, ''))
  .sort()
  .map((path) => [path, createHash('sha256').update(readFileSync(`public/${path}`)).digest('hex').slice(0, 8)]));

/** Lists every built file, and every model with its version, in build-files.json, so the offline helper (public/sw.js) can tell which stored ones are old. */
const listBuildFiles: Plugin = {
  name: 'list-build-files',
  generateBundle: {
    order: 'post',
    handler(_options, bundle) {
      const files = Object.keys(bundle).filter((file) => file.startsWith('assets/')).map((file) => `/${file}`);
      for (const [path, version] of Object.entries(modelVersions)) files.push(`/${path}?v=${version}`);
      this.emitFile({ type: 'asset', fileName: 'build-files.json', source: JSON.stringify(files) });
    },
  },
};

export default defineConfig(({ command }) => ({
  // (While developing, models are always read fresh.)
  define: { __MODEL_VERSIONS__: JSON.stringify(command === 'build' ? modelVersions : {}) },
  // Some tests lay out the whole town, which takes a busy computer more than the usual 5 seconds.
  test: { testTimeout: 20_000 },
  base: './',
  plugins: [listBuildFiles],
  server: { proxy: liveFeedProxy },
  preview: { proxy: liveFeedProxy },
}));
