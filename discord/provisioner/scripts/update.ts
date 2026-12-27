#!/usr/bin/env node
/** Apply non-destructive configuration changes. Never deletes resources or changes channel types. */
import { runCliProvision } from '../src/cli.ts';

runCliProvision('update', process.argv.slice(2)).catch((err) => {
  console.error(`Update failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
