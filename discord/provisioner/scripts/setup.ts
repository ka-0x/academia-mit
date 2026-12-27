#!/usr/bin/env node
/** Create missing Khaos Group Discord roles, categories and channels. Idempotent. */
import { runCliProvision } from '../src/cli.ts';

runCliProvision('setup', process.argv.slice(2)).catch((err) => {
  console.error(`Setup failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
