#!/usr/bin/env node
/** Run verification and write the Markdown and JSON report files. */
import { runCliVerify } from '../src/cli.ts';

runCliVerify(process.argv.slice(2), true).catch((err) => {
  console.error(`Report failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
