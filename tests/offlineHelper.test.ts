import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Runs `public/sw.js` with a pretend browser: `site` answers its requests, `stored` is what it has kept. */
function helper(site: (path: string) => Response, stored = new Map<string, Response>()) {
  const pathOf = (request: string | { url: string }) => new URL(typeof request === 'string' ? request : request.url, 'https://town.test').pathname;
  const cache = {
    match: async (request: string | { url: string }) => stored.get(pathOf(request))?.clone(),
    put: async (request: string | { url: string }, response: Response) => { stored.set(pathOf(request), response); },
    keys: async () => [...stored.keys()].map((path) => ({ url: `https://town.test${path}` })),
    delete: async (request: { url: string }) => stored.delete(pathOf(request)),
  };
  const listeners: Record<string, (event: object) => void> = {};
  const self = { location: { origin: 'https://town.test' }, addEventListener: (kind: string, run: (event: object) => void) => { listeners[kind] = run; } };
  new Function('self', 'caches', 'fetch', readFileSync('public/sw.js', 'utf8'))(self, { open: async () => cache }, async (request: string | { url: string }) => site(pathOf(request)));
  return {
    stored,
    async get(path: string, mode = 'cors'): Promise<string> {
      let answer: Promise<Response> | undefined;
      listeners.fetch({ request: { url: `https://town.test${path}`, method: 'GET', mode }, respondWith: (response: Promise<Response>) => { answer = response; } });
      return (await answer!).text();
    },
    async store(paths: string[]): Promise<void> {
      let done: Promise<void> | undefined;
      listeners.message({ data: { store: paths }, waitUntil: (work: Promise<void>) => { done = work; } });
      await done;
    },
  };
}

const page = () => new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } });
const code = () => new Response('run()', { headers: { 'content-type': 'text/javascript' } });

describe('the offline helper, when the site answers with its web page in place of a missing file', () => {
  it("doesn't keep the page as the file, and gets the file once it's there", async () => {
    let there = false;
    const sw = helper(() => (there ? code() : page()));
    await sw.get('/assets/index.js');
    await sw.store(['/assets/index.js', '/data/map.json']);
    await sw.get('/data/map.json');
    expect(sw.stored.size).toBe(0);
    there = true;
    expect(await sw.get('/assets/index.js')).toBe('run()');
    expect(sw.stored.has('/assets/index.js')).toBe(true);
  });

  it('replaces a page an earlier visit kept as the file', async () => {
    const sw = helper(code, new Map([['/assets/index.js', page()]]));
    expect(await sw.get('/assets/index.js')).toBe('run()');
    const other = helper(code, new Map([['/assets/index.js', page()]]));
    await other.store(['/assets/index.js']);
    expect(await other.stored.get('/assets/index.js')!.text()).toBe('run()');
  });

  it('still keeps good files, and the page itself, for opening offline', async () => {
    let online = true;
    const sw = helper((path) => { if (!online) throw new Error('offline'); return path === '/' ? page() : code(); });
    await sw.get('/', 'navigate');
    await sw.get('/assets/index.js');
    online = false;
    expect(await sw.get('/', 'navigate')).toBe('<!doctype html>');
    expect(await sw.get('/assets/index.js')).toBe('run()');
  });
});
