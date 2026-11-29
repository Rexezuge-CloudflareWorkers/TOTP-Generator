import { AbstractEntrypointWorker, createLogger } from '@rexezuge/runtime';
import { createApiApp } from '@rexezuge/http/hono';
import type { ApiApp } from '@rexezuge/http/hono';
import { registerTotpRoutes } from './routes';

/**
 * The API's two routes.
 *
 * Both carry secret material — this is the only reason they exist — so both are
 * the `Cache-Control: no-store` surface.
 */
export const API_PATHS: readonly string[] = ['/generate-totp', '/generate-totp-batch'];

/**
 * One minute.
 */
export const RATE_LIMIT_WINDOW_MS = 60_000;

/**
 * Requests per window per client.
 *
 * The public surface had no budget at all; sixty is well above what a person
 * clicking around the SPA spends and well below what enumerating a key space
 * needs. The limiter is per-isolate — the honest limit is a shared budget that
 * Cloudflare's rate limiting rules can add later — but a per-isolate ceiling
 * still turns an unbounded surface into a bounded one.
 */
export const RATE_LIMIT_MAX_REQUESTS = 60;

export const RATE_LIMIT_KEY_PREFIX = 'totp-generator';

/**
 * Whether a pathname is one of the secret-bearing routes.
 */
export function isSensitivePath(pathname: string): boolean {
  return API_PATHS.includes(pathname);
}

export class TotpWorker extends AbstractEntrypointWorker {
  private readonly app: ApiApp<Env> = createApiApp<Env>({
    logger: (env) => createLogger('api', 'Rexezuge-CloudflareWorkers/TOTP-Generator', env),
    // Public API: the SPA runs from this origin on the worker deployment and
    // from a second one on Pages, so cross-origin callers keep working.
    cors: { origin: '*' },
    // eslint-disable-next-line sonarjs/todo-tag -- the `TODO(sdk)` marker is how SDK gaps are tracked for the family migration
    // TODO(sdk): `sensitivePaths` is prefix-only (`/generate-totp` becomes `/generate-totp/`), so these two exact
    // routes would not get `Cache-Control: no-store`. The `beforeAuth` hook below sets it explicitly until the
    // option accepts a predicate.
    sensitivePaths: [],
    hooks: {
      beforeAuth: [
        async (c, next): Promise<void> => {
          await next();
          if (isSensitivePath(c.req.path)) {
            c.header('Cache-Control', 'no-store');
          }
        },
      ],
    },
    // Both secret-bearing routes are public, so the JSON content-type guard (default: `/user/*`, `/api/*`) is
    // pointed at the one mutation.
    hardening: { contentType: { paths: ['/generate-totp-batch'] } },
    rateLimits: [{ path: '*', keyPrefix: RATE_LIMIT_KEY_PREFIX, windowMs: RATE_LIMIT_WINDOW_MS, max: RATE_LIMIT_MAX_REQUESTS, key: 'ip' }],
    routes: registerTotpRoutes,
  });

  protected onRequest(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return Promise.resolve(this.app.fetch(request, env, ctx));
  }
}
