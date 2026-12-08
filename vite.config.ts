import { HttpsProxyAgent } from 'https-proxy-agent';
import { defineConfig } from 'vite';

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
};

export default defineConfig({
  base: './',
  server: { proxy: liveFeedProxy },
  preview: { proxy: liveFeedProxy },
});
