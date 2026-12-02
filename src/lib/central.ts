// Keystone Central reporter: tells the Keystone Central registry "this app, this version, this device" at most once every 6 hours.
// Write-only and silent: never shows anything, never throws, never retries. Does nothing unless KEYSTONE_CENTRAL_URL and
// KEYSTONE_REPORT_KEY were set when the app was built (vite.config.ts). Sends only: app id, version, a random device id, platform.
// The device id lives under its own new key, kc_device (kc_last holds the time of the last report); no existing key is touched.
//
// PUBLIC REPO: this repository is public, so the report key is NOT a secret. It is write-only by design (it can only add "app X, version V,
// device D" rows to the registry, never read anything), and the registry rate-limits and validates every report. Never put the view key here.
// Cross-origin: served from GitHub Pages, so the registry's ALLOWED_ORIGINS must include https://problemchild02.github.io and it must
// answer the preflight with Access-Control-Allow-Headers: content-type, x-report-key and Allow-Methods: POST.
declare const __KC_URL__: string | undefined;
declare const __KC_KEY__: string | undefined;
declare const __KC_VERSION__: string | undefined;

export const REPORT_EVERY_MS = 6 * 3600 * 1000;

export interface ReportOptions { app: string; url: string; key: string; version: string; sha?: string | null; build?: number | null; platform?: string }
export interface ReportDeps {
  storage?: Pick<Storage, 'getItem' | 'setItem'>;
  fetch?: typeof fetch;
  now?: () => number;
  random?: () => string;
}

const cut = (v: unknown) => (v == null || v === '' ? null : String(v).slice(0, 80));

/** The exact body that is sent (nothing else is ever added). */
export function buildPayload(o: Pick<ReportOptions, 'app' | 'version' | 'sha' | 'build' | 'platform'>, device: string) {
  return { app: o.app, device, platform: o.platform || 'web', version: cut(o.version) || 'unknown',
    build: Number.isInteger(o.build) ? (o.build as number) : null, sha: cut(o.sha) };
}

function randomId(): string {
  const c = globalThis.crypto;
  return c && c.randomUUID ? c.randomUUID() : Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10)).join('');
}

/** Resolves true if a report was sent, false for any other reason (not set up, too soon, or failed). Never rejects. */
export async function report(o: ReportOptions, deps: ReportDeps = {}): Promise<boolean> {
  try {
    if (!o || !o.url || !o.key || !o.app) return false;
    const store = deps.storage || localStorage;
    const now = (deps.now || Date.now)();
    const last = Number(store.getItem('kc_last')) || 0;
    if (last && now - last >= 0 && now - last < REPORT_EVERY_MS) return false;
    let id = store.getItem('kc_device');
    if (!id || id.length < 16) { id = (deps.random || randomId)(); store.setItem('kc_device', id); }
    const body = JSON.stringify(buildPayload(o, id));
    store.setItem('kc_last', String(now)); // before sending: a failure waits for the next window, never a retry loop
    const res = await (deps.fetch || fetch)(o.url.replace(/\/+$/, '') + '/api/report', {
      method: 'POST', mode: 'cors', keepalive: true, credentials: 'omit',
      headers: { 'content-type': 'application/json', 'x-report-key': o.key }, body,
    });
    return Boolean(res && res.ok);
  } catch { return false; }
}

/** Called once from main.tsx a few seconds after start. */
export function startCentralReport(): void {
  try {
    const url = typeof __KC_URL__ === 'string' ? __KC_URL__ : '';
    const key = typeof __KC_KEY__ === 'string' ? __KC_KEY__ : '';
    if (!url || !key) return;
    const version = typeof __KC_VERSION__ === 'string' && __KC_VERSION__ ? __KC_VERSION__ : 'unknown';
    setTimeout(() => { void report({ app: 'daily-brief', url, key, version, sha: /^[0-9a-f]{40}$/.test(version) ? version : null }); }, 8000);
  } catch { /* silent */ }
}
