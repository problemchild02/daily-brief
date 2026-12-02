// The Keystone Central reporter: does nothing unless set up, at most one report per 6 hours,
// sends exactly the documented fields, and stays silent when anything fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { report, buildPayload, REPORT_EVERY_MS } from '../src/lib/central';

const cfg = { app: 'daily-brief', url: 'https://kc.example', key: 'k', version: 'abc123' };
function mk(over: Record<string, unknown> = {}) {
  const m = new Map<string, string>(); let t = 1e12; const calls: [string, RequestInit][] = [];
  const storage = { getItem: (k: string) => (m.has(k) ? m.get(k)! : null), setItem: (k: string, v: string) => { m.set(k, String(v)); } };
  const deps = { storage, now: () => t, random: () => 'r'.repeat(20),
    fetch: (async (u: string, i: RequestInit) => { calls.push([u, i]); return { ok: true } as Response; }) as unknown as typeof fetch, ...over };
  return { m, calls, deps, tick: (ms: number) => { t += ms; } };
}

test('does nothing when the address or key is empty', async () => {
  for (const c of [{ ...cfg, url: '' }, { ...cfg, key: '' }]) {
    const x = mk(); assert.equal(await report(c, x.deps), false); assert.equal(x.calls.length, 0); assert.equal(x.m.size, 0);
  }
});
test('sends one POST with exactly the documented fields', async () => {
  const x = mk(); assert.equal(await report(cfg, x.deps), true);
  const [url, init] = x.calls[0];
  assert.equal(url, 'https://kc.example/api/report');
  assert.equal(init.method, 'POST'); assert.equal(init.mode, 'cors'); assert.equal(init.keepalive, true); assert.equal(init.credentials, 'omit');
  assert.equal((init.headers as Record<string, string>)['x-report-key'], 'k');
  assert.deepEqual(JSON.parse(init.body as string), { app: 'daily-brief', device: 'r'.repeat(20), platform: 'web', version: 'abc123', build: null, sha: null });
  assert.equal(x.m.get('kc_device'), 'r'.repeat(20));
});
test('at most once every 6 hours, same device id', async () => {
  const x = mk(); await report(cfg, x.deps);
  x.tick(REPORT_EVERY_MS - 1000); assert.equal(await report(cfg, x.deps), false);
  x.tick(2000); assert.equal(await report(cfg, { ...x.deps, random: () => 'z'.repeat(20) }), true);
  assert.equal(x.calls.length, 2); assert.equal(JSON.parse(x.calls[1][1].body as string).device, 'r'.repeat(20));
});
test('a failed send is silent and not retried before the next window', async () => {
  const x = mk({ fetch: async () => { throw new Error('offline'); } });
  assert.equal(await report(cfg, x.deps), false);
  let n = 0; x.deps.fetch = (async () => { n++; return { ok: true } as Response; }) as unknown as typeof fetch;
  assert.equal(await report(cfg, x.deps), false); assert.equal(n, 0);
  const y = mk({ fetch: async () => ({ ok: false, status: 500 }) });
  assert.equal(await report(cfg, y.deps), false);
});
test('storage that throws is silent', async () => {
  const bad = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.equal(await report(cfg, mk({ storage: bad }).deps), false);
});
test('payload trims long values', () => {
  const p = buildPayload({ app: 'a', version: 'v'.repeat(200), build: 5 }, 'd');
  assert.equal(p.version.length, 80); assert.equal(p.build, 5); assert.equal(p.sha, null);
});
