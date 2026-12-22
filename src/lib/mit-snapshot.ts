import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { MitSnapshot } from './mit-subjects';

// Project-root path: works from src/lib (dev) and dist/chunks (build).
const SNAPSHOT_FILE = fileURLToPath(new URL('../../src/data/mit-subjects.json', import.meta.url));

let cache: MitSnapshot | null = null;

/** Build-time snapshot of MIT subject data (refreshed by scripts/fetch-mit-subjects.mjs). */
export function getMitSnapshot(): MitSnapshot {
  if (!cache) {
    cache = JSON.parse(fs.readFileSync(SNAPSHOT_FILE, 'utf8')) as MitSnapshot;
  }
  return cache;
}
