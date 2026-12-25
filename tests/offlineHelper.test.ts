import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { versioned } from '../src/modelVersions';

/** Runs `public/sw.js` with a pretend browser: `site` answers its requests, `stored` is what it has kept. */
function helper(site: (path: string) => Response, stored = new Map<string, Response>()) {
  const pathOf = (request: string | { url: string }) => new URL(typeof request === 'string' ? request : request.url, 'https://town.test').href.slice('https://town.test'.length);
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
    async store(paths: string[], finished = false): Promise<void> {
      let done: Promise<void> | undefined;
      listeners.message({ data: { store: paths, finished }, waitUntil: (work: Promise<void>) => { done = work; } });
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

describe('the offline helper, clearing out old versions of the site', () => {
  const kept = (...paths: string[]) => new Map(paths.map((path) => [path, code()]));
  /** The site online, with these files in its newest version. */
  const online = (...files: string[]) => (path: string) =>
    path === '/build-files.json' ? Response.json(files) : files.includes(path) ? code() : page();

  it("forgets the old version's files once the new version has loaded and is stored", async () => {
    const sw = helper(online('/assets/new.js'), kept('/assets/old.js', '/models/hall.glb'));
    await sw.store(['/', '/assets/new.js'], true);
    expect([...sw.stored.keys()].sort()).toEqual(['/', '/assets/new.js', '/models/hall.glb']);
  });

  it('forgets nothing without a connection', async () => {
    const sw = helper(() => { throw new Error('offline'); }, kept('/assets/index.js', '/assets/landmarks.js'));
    await sw.store(['/', '/assets/index.js'], true);
    expect(sw.stored.size).toBe(2);
  });

  it('forgets nothing while the town is still loading', async () => {
    const sw = helper(online('/assets/new.js'), kept('/assets/old.js'));
    await sw.store(['/assets/new.js']);
    expect(sw.stored.has('/assets/old.js')).toBe(true);
  });

  it("keeps the newest version's files that this visit didn't need", async () => {
    const sw = helper(online('/assets/index.js', '/assets/driving.js'), kept('/assets/index.js', '/assets/driving.js'));
    await sw.store(['/assets/index.js'], true);
    expect(sw.stored.has('/assets/driving.js')).toBe(true);
  });

  it('forgets nothing if the site was updated while the page was open', async () => {
    const sw = helper(online('/assets/new.js'), kept('/assets/old.js', '/assets/old-landmarks.js'));
    await sw.store(['/assets/old.js'], true);
    expect(sw.stored.size).toBe(2);
  });

  it("forgets nothing if a new file couldn't be stored, or the list of files isn't there", async () => {
    const files = online('/assets/new.js');
    const missing = helper((path) => (path === '/assets/new.js' ? page() : files(path)), kept('/assets/old.js'));
    await missing.store(['/assets/new.js'], true);
    expect(missing.stored.has('/assets/old.js')).toBe(true);
    const unlisted = helper((path) => (path === '/build-files.json' ? page() : code()), kept('/assets/old.js'));
    await unlisted.store(['/assets/new.js'], true);
    expect(unlisted.stored.has('/assets/old.js')).toBe(true);
  });
});

describe('the offline helper and models that have been remade', () => {
  const old = () => new Response('old hall'), fresh = () => new Response('new hall');

  it('never gives new code an old model', async () => {
    const sw = helper(fresh, new Map([['/models/hall.glb', old()], ['/models/hall.glb?v=1', old()]]));
    expect(await sw.get('/models/hall.glb?v=2')).toBe('new hall');
    expect(await sw.get('/models/hall.glb')).toBe('new hall');
  });

  it('keeps each version for opening offline, without asking for it again', async () => {
    let asked = 0;
    const sw = helper(() => { asked++; return fresh(); });
    await sw.store(['/models/hall.glb?v=2']);
    expect(await sw.get('/models/hall.glb?v=2')).toBe('new hall');
    expect(asked).toBe(1);
  });

  it('forgets the old ones once the new version has loaded', async () => {
    const files = ['/assets/new.js', '/models/hall.glb?v=2', '/models/shop.glb?v=5'];
    const sw = helper((path) => (path === '/build-files.json' ? Response.json(files) : files.includes(path) ? fresh() : page()), new Map([['/models/hall.glb', old()], ['/models/hall.glb?v=1', old()], ['/models/shop.glb?v=5', old()]]));
    await sw.store(['/assets/new.js', '/models/hall.glb?v=2'], true);
    expect([...sw.stored.keys()].sort()).toEqual(['/assets/new.js', '/models/hall.glb?v=2', '/models/shop.glb?v=5']);
  });

  it('adds the version to a model and leaves everything else alone', () => {
    const versions = { 'models/hall.glb': 'abc' };
    expect(versioned('models/hall.glb', versions)).toBe('models/hall.glb?v=abc');
    for (const url of ['data/map.json', 'blob:https://town.test/1', 'constructor']) expect(versioned(url, versions)).toBe(url);
  });
});

describe('the offline helper and the app icons', () => {
  const icon = '/icons/icon-192.png';

  it('shows a new icon to someone who has the old one stored, and keeps it for later', async () => {
    const sw = helper(() => new Response('new icon'), new Map([[icon, new Response('old icon')]]));
    expect(await sw.get(icon)).toBe('new icon');
    expect(await sw.stored.get(icon)!.clone().text()).toBe('new icon');
  });

  it('falls back to the stored icon without a connection', async () => {
    const sw = helper(() => { throw new Error('offline'); }, new Map([[icon, new Response('old icon')]]));
    expect(await sw.get(icon)).toBe('old icon');
  });
});
