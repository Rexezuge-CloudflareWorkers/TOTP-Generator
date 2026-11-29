#!/usr/bin/env tsx

/**
 * Materializes `wrangler.jsonc` and provisions what it refers to.
 *
 * The five ordered calls are `@rexezuge/tooling`'s, converged from the other
 * repos' copies. The entrypoint stays so `pnpm run prepare-config` and the
 * deploy job keep naming a path of this repo's own.
 *
 * Unlike the repos with bindings, this one passes nothing to
 * `provisionWranglerResources`: the TOTP API owns no D1 database, KV namespace
 * or secret store, and the explicit empty map is the statement of that fact —
 * omitting the argument would silently provision the kit's example cache
 * namespace instead.
 *
 * TODO(sdk): replace this file with `rexezuge prepare-wrangler` (and delete it) once that command can be told a
 * repo has no KV. It calls `provisionWranglerResources()` with the kit's default `{ CACHE }` namespace map, so
 * on this repo it would inject a `CACHE` KV binding and create a namespace the worker never reads. The reusable
 * `worker-cd.yml` also hard-codes that command, so the CD caller is blocked on the same SDK fix.
 */
import {
  applyTopLevelPatch,
  applyVarsPatch,
  ensureMinimumConfigVersion,
  prepareConfigFile,
} from '@rexezuge/tooling/src/scripts/wrangler-config/patches';
import { provisionWranglerResources } from '@rexezuge/tooling/src/scripts/wrangler-config/resources';

prepareConfigFile();
ensureMinimumConfigVersion();
applyTopLevelPatch();
applyVarsPatch();
provisionWranglerResources({});
console.log('Wrangler configuration is ready.');
