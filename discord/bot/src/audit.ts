import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export interface AuditLogger {
  log(event: string, fields?: Record<string, unknown>): void;
}

/** Structured audit log to stdout and an optional JSONL file. Never logs secrets or message content. */
export function createAuditLogger(file?: string | null, stream: NodeJS.WritableStream = process.stdout): AuditLogger {
  return {
    log(event, fields = {}) {
      const record = { ts: new Date().toISOString(), level: 'audit', event, ...fields };
      stream.write(`${JSON.stringify(record)}\n`);
      if (file) {
        try {
          mkdirSync(dirname(file), { recursive: true });
          appendFileSync(file, `${JSON.stringify(record)}\n`, 'utf8');
        } catch {
          // Audit file failure must not crash the bot; stdout line was written.
        }
      }
    },
  };
}
