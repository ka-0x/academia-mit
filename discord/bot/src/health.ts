import http from 'node:http';

export interface HealthStatus {
  ok: boolean;
  service: string;
  version: string;
  uptimeSec: number;
  discordReady: boolean;
  guildId: string;
  notificationEndpoint: 'enabled' | 'disabled';
}

export interface HealthServerOptions {
  host: string;
  port: number;
  getStatus: () => HealthStatus;
  onNotification?: (rawBody: string, headers: http.IncomingHttpHeaders) => Promise<{ status: number; body: Record<string, unknown> }>;
  log: (event: string, fields?: Record<string, unknown>) => void;
}

const MAX_BODY_BYTES = 64 * 1024;

/** HTTP health endpoint and optional future notification endpoint. */
export function createHealthServer(options: HealthServerOptions): http.Server {
  return http.createServer(async (req, res) => {
    const respond = (status: number, body: unknown) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(body));
    };
    const url = req.url?.split('?')[0] ?? '/';
    try {
      if (req.method === 'GET' && (url === '/healthz' || url === '/health')) {
        const status = options.getStatus();
        respond(status.ok ? 200 : 503, status);
        return;
      }
      if (url === '/internal/notifications') {
        if (req.method !== 'POST') {
          respond(405, { ok: false, error: 'method_not_allowed' });
          return;
        }
        if (!options.onNotification) {
          respond(404, { ok: false, error: 'notification_endpoint_disabled' });
          return;
        }
        const chunks: Buffer[] = [];
        let total = 0;
        for await (const chunk of req) {
          total += (chunk as Buffer).length;
          if (total > MAX_BODY_BYTES) {
            respond(413, { ok: false, error: 'payload_too_large' });
            req.destroy();
            return;
          }
          chunks.push(chunk as Buffer);
        }
        const raw = Buffer.concat(chunks).toString('utf8');
        const result = await options.onNotification(raw, req.headers);
        respond(result.status, result.body);
        return;
      }
      respond(404, { ok: false, error: 'not_found' });
    } catch (err) {
      options.log('http.error', { path: url, error: err instanceof Error ? err.message : 'unknown' });
      respond(500, { ok: false, error: 'internal_error' });
    }
  });
}
