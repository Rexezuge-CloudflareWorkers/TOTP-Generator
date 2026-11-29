import { registerContract } from '@rexezuge/http/hono';
import type { ApiApp } from '@rexezuge/http/hono';
import { totpContract } from '@totp-generator/contracts';
import { computeRemaining, generateSingleTotp } from './lib/totp';

/**
 * Register the contract's two endpoints. Validation, defaults and the OpenAPI
 * document come from the contract; what is left here is generating the codes. A
 * key otplib cannot decode throws a `BadRequestError` from `generateSingleTotp`,
 * which the app's error boundary maps to a 400.
 */
export function registerTotpRoutes(app: ApiApp<Env>): void {
  registerContract(app, totpContract, {
    generateTotp: async ({ query }) => ({
      otp: generateSingleTotp({
        key: query.key,
        digits: query.digits,
        period: query.period,
        algorithm: query.algorithm,
        timeOffset: query.timeOffset,
      }),
      remaining: computeRemaining(query.period),
    }),
    generateTotpBatch: async ({ body }) => ({
      otps: body.offsets.map((offset) => ({
        offset,
        otp: generateSingleTotp({ key: body.key, digits: body.digits, period: body.period, algorithm: body.algorithm, timeOffset: offset }),
      })),
      remaining: computeRemaining(body.period),
    }),
  });
}
