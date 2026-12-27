#!/usr/bin/env node
/** Read-only verification of the KHAOS GROUP Discord server against configuration. */
import { runCliVerify } from '../src/cli.ts';

runCliVerify(process.argv.slice(2)).catch((err) => {
  console.error(`Verification failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
