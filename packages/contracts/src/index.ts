import { defineContract, defineEndpoint } from '@rexezuge/contracts';
import { z } from 'zod';

/**
 * The TOTP API's two endpoints, shared by the worker (which registers them) and
 * the SPA (which calls them through `createContractClient`).
 */

export const DEFAULT_OFFSETS = [-30, 0, 30] as const;
export const MAX_OFFSETS = 10;

const KEY_MESSAGE = 'Key must be at least 16 characters long.';
const DIGITS_MESSAGE = 'Digits must be between 6 and 8.';
const PERIOD_MESSAGE = 'Period must be between 10 and 60 seconds.';
const OFFSET_MESSAGE = 'Each offset must be between -3600 and 3600 seconds.';

/**
 * The secret, with every whitespace run removed before the length check: users
 * paste keys grouped in fours. A missing key fails the same check as a short one.
 */
const keySchema = z
  .string({ error: KEY_MESSAGE })
  .transform((value) => value.replaceAll(/\s+/g, ''))
  .pipe(z.string().min(16, KEY_MESSAGE));

const algorithmSchema = z.enum(['SHA-1', 'SHA-256', 'SHA-512']).default('SHA-1');

const digitsSchema = z.coerce.number().int().min(6, DIGITS_MESSAGE).max(8, DIGITS_MESSAGE);
const periodSchema = z.coerce.number().int().min(10, PERIOD_MESSAGE).max(60, PERIOD_MESSAGE);

const singleQuery = z.object({
  key: keySchema,
  digits: digitsSchema.default(6),
  period: periodSchema.default(30),
  algorithm: algorithmSchema,
  timeOffset: z.coerce
    .number()
    .int()
    .min(-3600, 'Time offset must be between -3600 and 3600 seconds.')
    .max(3600, 'Time offset must be between -3600 and 3600 seconds.')
    .default(0),
});

const batchBody = z.object({
  key: keySchema,
  digits: digitsSchema.default(6),
  period: periodSchema.default(30),
  algorithm: algorithmSchema,
  offsets: z
    .array(z.coerce.number().int().min(-3600, OFFSET_MESSAGE).max(3600, OFFSET_MESSAGE))
    .min(1, 'At least one offset is required.')
    .max(MAX_OFFSETS, `At most ${MAX_OFFSETS} offsets are allowed.`)
    .default([...DEFAULT_OFFSETS]),
});

const singleResponse = z.object({ otp: z.string(), remaining: z.number() });

const batchResponse = z.object({
  otps: z.array(z.object({ offset: z.number(), otp: z.string() })),
  remaining: z.number(),
});

export const totpContract = defineContract({
  generateTotp: defineEndpoint({
    method: 'GET',
    path: '/generate-totp',
    summary: 'Generate a TOTP code',
    description:
      'Generates a Time-based One-Time Password (TOTP) based on a provided secret key, number of digits, time period, and algorithm.',
    tags: ['TOTP'],
    auth: 'public',
    query: singleQuery,
    response: singleResponse,
    errors: { 400: 'Invalid request parameters' },
  }),
  generateTotpBatch: defineEndpoint({
    method: 'POST',
    path: '/generate-totp-batch',
    summary: 'Generate multiple TOTP codes in a single request',
    description:
      'Generates Time-based One-Time Passwords (TOTPs) for multiple time offsets (e.g. previous, current, next) based on a shared secret key, number of digits, time period, and algorithm. Consolidates what would otherwise be multiple GET /generate-totp calls into one round trip.',
    tags: ['TOTP'],
    auth: 'public',
    body: batchBody,
    response: batchResponse,
    errors: { 400: 'Invalid request parameters' },
  }),
});

export type TotpBatchResponse = z.infer<typeof batchResponse>;
export type TotpBatchEntry = TotpBatchResponse['otps'][number];
export type TotpAlgorithm = z.infer<typeof algorithmSchema>;
