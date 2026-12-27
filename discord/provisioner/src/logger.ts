import type { Logger } from './transport.ts';

/** Structured JSON logger; never logs tokens or request bodies. */
export function createLogger(stream: NodeJS.WritableStream = process.stdout): Logger {
  const write = (level: string, event: string, fields?: Record<string, unknown>) => {
    const line = JSON.stringify({ ts: new Date().toISOString(), level, event, ...(fields ?? {}) });
    stream.write(`${line}\n`);
  };
  return {
    info: (event, fields) => write('info', event, fields),
    warn: (event, fields) => write('warn', event, fields),
    error: (event, fields) => write('error', event, fields),
    debug: (event, fields) => {
      if (process.env.DISCORD_LOG_LEVEL === 'debug') write('debug', event, fields);
    },
  };
}

export function silentLogger(): Logger {
  return { info: () => {}, warn: () => {}, error: () => {}, debug: () => {} };
}
