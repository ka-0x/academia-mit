#!/usr/bin/env node
// Removes every sample entry from the site content.
//
// A file counts as a sample when its frontmatter or YAML has `sample: true`, or
// when it still contains the marker `[SAMPLE: delete me]`. The script also
// removes sample PDFs that removed research entries point to.
//
// Usage:
//   npm run clean:samples            # delete the sample files
//   npm run clean:samples -- --dry-run   # only list what would be removed

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = path.join(ROOT, 'content');
const PUBLIC = path.join(ROOT, 'public');
const dryRun = process.argv.includes('--dry-run');

const SAMPLE_COLLECTIONS = ['notes', 'lectures', 'research', 'projects', 'events', 'blog'];
const SAMPLE_MARK = '[SAMPLE: delete me]';
const SAMPLE_FLAG = /^\s*sample:\s*true\s*$/m;
const PDF_REF = /^\s*pdf:\s*["']?([^"'\n]+)["']?\s*$/m;

async function walk(dir) {
  let entries = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else files.push(full);
  }
  return files;
}

const removed = [];
const pdfs = new Set();

for (const collection of SAMPLE_COLLECTIONS) {
  const dir = path.join(CONTENT, collection);
  for (const file of await walk(dir)) {
    if (!/\.(md|mdx|ya?ml|json)$/i.test(file)) continue;
    const text = await fs.readFile(file, 'utf8');
    const isSample = SAMPLE_FLAG.test(text) || text.includes(SAMPLE_MARK);
    if (!isSample) continue;
    const pdfMatch = PDF_REF.exec(text);
    if (pdfMatch) {
      const ref = pdfMatch[1].trim();
      if (ref && !/^https?:\/\//i.test(ref)) pdfs.add(ref);
    }
    removed.push(path.relative(ROOT, file));
    if (!dryRun) await fs.rm(file);
  }
}

for (const ref of pdfs) {
  const clean = ref.replace(/^\/+/, '');
  const file = path.join(PUBLIC, clean);
  if (!path.resolve(file).startsWith(PUBLIC + path.sep)) continue;
  try {
    await fs.access(file);
  } catch {
    continue;
  }
  removed.push(path.relative(ROOT, file));
  if (!dryRun) await fs.rm(file);
}

if (removed.length === 0) {
  console.log('No sample entries found. Nothing to remove.');
} else {
  console.log(dryRun ? 'Would remove these sample files:' : 'Removed these sample files:');
  for (const file of removed) console.log(`  - ${file}`);
  console.log(dryRun ? `\n${removed.length} file(s) would be removed. Run without --dry-run to delete them.` : `\n${removed.length} file(s) removed. Run "npm run build" to rebuild the site.`);
}
