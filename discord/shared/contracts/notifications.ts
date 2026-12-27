/**
 * Future website -> Discord notification contract.
 *
 * The website notification engine stays the source of truth. This contract
 * defines how a website event may be sent to the Discord bot later, without
 * duplicating notification logic in the website.
 *
 * Transport (future phase): POST /internal/notifications on the bot's HTTP
 * server with JSON body = NotificationEvent and headers:
 *   x-khaos-timestamp: unix seconds
 *   x-khaos-signature: hex HMAC-SHA256(secret, `${timestamp}.${rawBody}`)
 * The endpoint must be disabled when DISCORD_NOTIFY_WEBHOOK_SECRET is empty.
 * Replay protection: timestamp window + delivered event id store.
 * Duplicate prevention: event id is unique; repeated ids are rejected with 409.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { z } from 'zod';

export const NOTIFICATION_TYPES = ['academic', 'research', 'ctf', 'engineering', 'announcement', 'meeting', 'milestone'] as const;

export const notificationEventSchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9:_-]{3,120}$/, 'Event id must be 3-120 safe characters'),
  type: z.enum(NOTIFICATION_TYPES),
  title: z.string().min(1).max(200),
  body: z.string().max(2000).default(''),
  url: z.string().url().max(500).refine((url) => /^https?:\/\//i.test(url), 'URL must use http or https'),
  createdAt: z.string().datetime(),
  course: z.string().max(80).optional(),
  destination: z.string().regex(/^[a-z0-9-]{1,64}$/).optional(),
});

export type NotificationEvent = z.infer<typeof notificationEventSchema>;

export const SIGNATURE_HEADER = 'x-khaos-signature';
export const TIMESTAMP_HEADER = 'x-khaos-timestamp';
export const MAX_CLOCK_SKEW_SECONDS = 300;

export function signNotification(rawBody: string, timestampSeconds: number | string, secret: string): string {
  return createHmac('sha256', secret).update(`${timestampSeconds}.${rawBody}`).digest('hex');
}

export interface VerifyResult {
  ok: boolean;
  reason?: 'missing_headers' | 'bad_timestamp' | 'timestamp_out_of_window' | 'bad_signature' | 'invalid_payload';
  event?: NotificationEvent;
}

/** Verify timestamp, HMAC signature (constant-time) and payload shape. */
export function verifyNotificationRequest(input: {
  rawBody: string;
  timestamp: string | undefined;
  signature: string | undefined;
  secret: string;
  nowSeconds?: number;
  maxSkewSeconds?: number;
}): VerifyResult {
  if (!input.timestamp || !input.signature) return { ok: false, reason: 'missing_headers' };
  if (!/^\d{9,12}$/.test(input.timestamp)) return { ok: false, reason: 'bad_timestamp' };
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  const skew = input.maxSkewSeconds ?? MAX_CLOCK_SKEW_SECONDS;
  if (!input.secret || input.secret.length < 32) return { ok: false, reason: 'bad_signature' };
  if (Math.abs(now - Number(input.timestamp)) > skew) return { ok: false, reason: 'timestamp_out_of_window' };
  const expected = signNotification(input.rawBody, input.timestamp, input.secret);
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(input.signature.toLowerCase(), 'hex');
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, reason: 'bad_signature' };
  try {
    const parsed = notificationEventSchema.safeParse(JSON.parse(input.rawBody));
    if (!parsed.success) return { ok: false, reason: 'invalid_payload' };
    return { ok: true, event: parsed.data };
  } catch {
    return { ok: false, reason: 'invalid_payload' };
  }
}

export interface DeliveryRecord {
  id: string;
  type: NotificationEvent['type'];
  title: string;
  url: string;
  receivedAt: string;
  deliveredAt?: string;
  channelId?: string;
  status: 'delivered' | 'rejected' | 'failed';
  detail?: string;
}

/** File-backed dedupe and delivery log. Keeps only metadata, never full bodies. */
export class NotificationStore {
  private file: string | undefined;
  private delivered: Map<string, DeliveryRecord>;
  private log: DeliveryRecord[] = [];

  constructor(file?: string) {
    this.file = file;
    this.delivered = new Map();
    if (file && existsSync(file)) {
      try {
        const data = JSON.parse(readFileSync(file, 'utf8')) as { records?: DeliveryRecord[] };
        for (const record of data.records ?? []) {
          this.log.push(record);
          if (record.status === 'delivered') this.delivered.set(record.id, record);
        }
      } catch {
        // A corrupt store is ignored; new deliveries still work and overwrite it.
      }
    }
  }

  hasDelivered(id: string): boolean {
    return this.delivered.has(id);
  }

  async markDelivered(record: DeliveryRecord): Promise<void> {
    this.delivered.set(record.id, record);
    await this.append(record);
  }

  async append(record: DeliveryRecord): Promise<void> {
    this.log.push(record);
    this.persist();
  }

  entries(): DeliveryRecord[] {
    return [...this.log];
  }

  private persist(): void {
    if (!this.file) return;
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(this.file, `${JSON.stringify({ records: this.log.slice(-1000) }, null, 2)}\n`, 'utf8');
  }
}

/** Route a notification type to a channel ID using a JSON env mapping. */
export function channelForType(type: NotificationEvent['type'], mapJson: string | undefined): string | null {
  if (!mapJson) return null;
  try {
    const map = JSON.parse(mapJson) as Record<string, string>;
    const channel = map[type];
    return typeof channel === 'string' && /^\d{17,20}$/.test(channel) ? channel : null;
  } catch {
    return null;
  }
}
