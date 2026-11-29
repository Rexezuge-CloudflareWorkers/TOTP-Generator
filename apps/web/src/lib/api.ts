import { createContractClient } from '@rexezuge/web';
import type { FetchFn } from '@rexezuge/web';
import { totpContract } from '@totp-generator/contracts';
import type { TotpAlgorithm, TotpBatchResponse } from '@totp-generator/contracts';
import { buildOffsets } from './otp';

/**
 * The API client.
 *
 * One request shape goes out — the batch endpoint, with the previous, current
 * and next offsets — so there is no `get`/`post` surface to keep in sync here,
 * just typed bodies.
 */

export interface TotpBatchRequest {
  key: string;
  digits: number;
  period: number;
  algorithm: string;
}

export type { TotpBatchEntry, TotpBatchResponse } from '@totp-generator/contracts';

export const TOTP_BATCH_PATH = totpContract.generateTotpBatch.path;

export interface TotpApi {
  generateBatch(request: TotpBatchRequest, signal?: AbortSignal): Promise<TotpBatchResponse>;
}

/**
 * Build the API over a specific `fetch`.
 *
 * A factory rather than a module-level constant so tests drive it with a fake
 * transport — including one that never settles, which is how the abort path is
 * exercised.
 */
export function createTotpApi(fetchFn: FetchFn): TotpApi {
  const client = createContractClient(totpContract, { fetchFn });

  return {
    generateBatch(request, signal) {
      return client.generateTotpBatch(
        { body: { ...request, algorithm: request.algorithm as TotpAlgorithm, offsets: buildOffsets(request.period) } },
        { signal },
      );
    },
  };
}

/**
 * The app's client, over the ambient `fetch`.
 *
 * The arrow defers the global lookup to call time, so a test that stubs
 * `globalThis.fetch` after this module is imported still intercepts every
 * request.
 */
export const totpApi: TotpApi = createTotpApi((input, init) => fetch(input, init));
