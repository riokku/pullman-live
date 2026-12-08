import { HttpsProxyAgent } from 'https-proxy-agent';
import { defineConfig } from 'vite';

// While developing, the browser can't read Pullman Transit's live feed
// directly (it doesn't allow other websites to), so Vite passes it through.
// If this computer reaches the internet through a proxy, use it too.
const outboundProxy = process.env.HTTPS_PROXY ?? process.env.https_proxy;
const liveFeedProxy = {
  '/api/vehicles': {
    target: 'https://pullmanbusbeacon.com',
    changeOrigin: true,
    rewrite: () => '/gtfs-rt/vehiclepositions',
    ...(outboundProxy && { agent: new HttpsProxyAgent(outboundProxy) }),
  },
};

export default defineConfig({
  base: './',
  server: { proxy: liveFeedProxy },
  preview: { proxy: liveFeedProxy },
});
