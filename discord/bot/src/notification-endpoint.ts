import type http from 'node:http';
import {
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
  NotificationStore,
  channelForType,
  verifyNotificationRequest,
  type NotificationEvent,
} from '../../shared/contracts/notifications.ts';
import type { BotConfig } from './config.ts';
import type { AuditLogger } from './audit.ts';

export interface NotificationHandlerOptions {
  config: BotConfig;
  store: NotificationStore;
  audit: AuditLogger;
  send: (channelId: string, event: NotificationEvent) => Promise<void>;
}

function headerValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * HTTPS-style signed webhook handler for the future website notification
 * integration. Disabled unless DISCORD_NOTIFY_WEBHOOK_SECRET is configured.
 * No website code calls it yet.
 */
export function createNotificationHandler(options: NotificationHandlerOptions) {
  return async (rawBody: string, headers: http.IncomingHttpHeaders): Promise<{ status: number; body: Record<string, unknown> }> => {
    const nowSec = Math.floor(Date.now() / 1000);
    if (!options.config.notifySecret) {
      return { status: 404, body: { ok: false, error: 'notification_endpoint_disabled' } };
    }
    const check = verifyNotificationRequest({
      rawBody,
      timestamp: headerValue(headers[TIMESTAMP_HEADER]),
      signature: headerValue(headers[SIGNATURE_HEADER]),
      secret: options.config.notifySecret,
      nowSeconds: nowSec,
    });
    if (!check.ok || !check.event) {
      options.audit.log('notify.rejected', { reason: check.reason });
      return { status: check.reason === 'bad_signature' || check.reason === 'missing_headers' ? 401 : 400, body: { ok: false, error: check.reason ?? 'invalid_request' } };
    }
    const event = check.event;
    if (options.store.hasDelivered(event.id)) {
      options.audit.log('notify.duplicate', { id: event.id, type: event.type });
      return { status: 409, body: { ok: false, error: 'duplicate_event' } };
    }
    const channelId = (event.destination ? channelForType(event.destination as NotificationEvent['type'], options.config.notifyChannelMap) : null)
      ?? channelForType(event.type, options.config.notifyChannelMap);
    if (!channelId) {
      options.audit.log('notify.unrouted', { id: event.id, type: event.type });
      await options.store.append({
        id: event.id,
        type: event.type,
        title: event.title,
        url: event.url,
        receivedAt: new Date().toISOString(),
        status: 'rejected',
        detail: 'No destination channel configured',
      });
      return { status: 422, body: { ok: false, error: 'no_destination_channel' } };
    }
    try {
      await options.send(channelId, event);
      const now = new Date().toISOString();
      await options.store.markDelivered({
        id: event.id,
        type: event.type,
        title: event.title,
        url: event.url,
        receivedAt: now,
        deliveredAt: now,
        channelId,
        status: 'delivered',
      });
      options.audit.log('notify.delivered', { id: event.id, type: event.type, channelId });
      return { status: 202, body: { ok: true, id: event.id } };
    } catch (err) {
      const now = new Date().toISOString();
      await options.store.append({
        id: event.id,
        type: event.type,
        title: event.title,
        url: event.url,
        receivedAt: now,
        channelId,
        status: 'failed',
        detail: err instanceof Error ? err.message : 'send failed',
      });
      options.audit.log('notify.failed', { id: event.id, channelId, error: err instanceof Error ? err.message : 'unknown' });
      return { status: 503, body: { ok: false, error: 'delivery_failed' } };
    }
  };
}
