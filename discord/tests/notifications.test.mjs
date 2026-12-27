import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  NotificationStore,
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
  channelForType,
  notificationEventSchema,
  signNotification,
  verifyNotificationRequest,
} from '../shared/contracts/notifications.ts';
import { createNotificationHandler } from '../bot/src/notification-endpoint.ts';

const SECRET = 'a'.repeat(48);
const event = {
  id: 'academic:6-100a:2027-01-02:lecture-1',
  type: 'academic',
  title: 'Finger Exercise 1 is ready',
  body: 'Open the exercise workspace in the website.',
  url: 'https://francis-nyoro.example/classes/6-100a#activity-w01-lecture-01',
  createdAt: '2027-01-02T08:00:00.000Z',
  course: '6.100',
};

test('notification event schema validates and rejects unsafe input', () => {
  assert.equal(notificationEventSchema.safeParse(event).success, true);
  assert.equal(notificationEventSchema.safeParse({ ...event, url: 'javascript:alert(1)' }).success, false);
  assert.equal(notificationEventSchema.safeParse({ ...event, type: 'unknown' }).success, false);
  assert.equal(notificationEventSchema.safeParse({ ...event, id: 'bad id with spaces' }).success, false);
});

test('signature verification accepts valid requests and rejects tampering, skew and missing headers', () => {
  const raw = JSON.stringify(event);
  const ts = 1800000000;
  const sig = signNotification(raw, ts, SECRET);
  const ok = verifyNotificationRequest({ rawBody: raw, timestamp: String(ts), signature: sig, secret: SECRET, nowSeconds: ts + 10 });
  assert.equal(ok.ok, true);
  assert.equal(ok.event.id, event.id);
  assert.equal(verifyNotificationRequest({ rawBody: raw, timestamp: String(ts), signature: sig, secret: SECRET, nowSeconds: ts }).ok, true);
  // Tampered body.
  const badBody = verifyNotificationRequest({ rawBody: raw.replace('ready', 'changed'), timestamp: String(ts), signature: sig, secret: SECRET, nowSeconds: ts });
  assert.equal(badBody.ok, false);
  assert.equal(badBody.reason, 'bad_signature');
  // Wrong secret.
  assert.equal(verifyNotificationRequest({ rawBody: raw, timestamp: String(ts), signature: sig, secret: 'b'.repeat(48), nowSeconds: ts }).reason, 'bad_signature');
  // Replay outside window.
  assert.equal(verifyNotificationRequest({ rawBody: raw, timestamp: String(ts), signature: sig, secret: SECRET, nowSeconds: ts + 301 }).reason, 'timestamp_out_of_window');
  // Missing headers and bad timestamp.
  assert.equal(verifyNotificationRequest({ rawBody: raw, timestamp: undefined, signature: sig, secret: SECRET, nowSeconds: ts }).reason, 'missing_headers');
  assert.equal(verifyNotificationRequest({ rawBody: raw, timestamp: 'abc', signature: sig, secret: SECRET, nowSeconds: ts }).reason, 'bad_timestamp');
  // Valid signature but invalid payload.
  const rawBad = JSON.stringify({ ...event, url: 'javascript:alert(1)' });
  const badPayload = verifyNotificationRequest({ rawBody: rawBad, timestamp: String(ts), signature: signNotification(rawBad, ts, SECRET), secret: SECRET, nowSeconds: ts });
  assert.equal(badPayload.reason, 'invalid_payload');
});

test('channel mapping is strict and rejects invalid channel IDs', () => {
  const map = JSON.stringify({ academic: '123456789012345678', research: 'not-a-channel' });
  assert.equal(channelForType('academic', map), '123456789012345678');
  assert.equal(channelForType('research', map), null);
  assert.equal(channelForType('ctf', map), null);
  assert.equal(channelForType('academic', undefined), null);
  assert.equal(channelForType('academic', 'not json'), null);
});

test('delivery store prevents duplicate delivery and logs metadata only', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'khaos-notify-'));
  try {
    const file = join(dir, 'store.json');
    const store = new NotificationStore(file);
    assert.equal(store.hasDelivered(event.id), false);
    await store.markDelivered({ id: event.id, type: event.type, title: event.title, url: event.url, receivedAt: '2027-01-02T08:00:01Z', status: 'delivered', channelId: '123456789012345678' });
    assert.equal(store.hasDelivered(event.id), true);
    const reopened = new NotificationStore(file);
    assert.equal(reopened.hasDelivered(event.id), true);
    assert.equal(reopened.entries().length, 1);
    assert.equal(JSON.stringify(reopened.entries()).includes(event.body), false, 'delivery log stores no message body');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('notification handler enforces auth, deduplicates, routes and logs failures', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'khaos-handler-'));
  try {
    const config = {
      token: 't',
      guildId: '111111111111111111',
      clientId: '222222222222222222',
      adminRoleIds: [],
      auditChannelId: null,
      auditLogFile: null,
      healthHost: '127.0.0.1',
      healthPort: 3001,
      notifyChannelMap: JSON.stringify({ academic: '123456789012345678' }),
      notifySecret: SECRET,
      notifyStoreFile: join(dir, 'store.json'),
    };
    const auditEvents = [];
    const audit = { log: (eventName, fields) => auditEvents.push({ eventName, ...(fields ?? {}) }) };
    const store = new NotificationStore(config.notifyStoreFile);
    const sent = [];
    let fail = false;
    const handler = createNotificationHandler({
      config,
      store,
      audit,
      send: async (channelId, ev) => {
        if (fail) throw new Error('Discord down');
        sent.push({ channelId, id: ev.id });
      },
    });
    const raw = JSON.stringify(event);
    const ts = Math.floor(Date.now() / 1000);
    const goodHeaders = { [TIMESTAMP_HEADER]: String(ts), [SIGNATURE_HEADER]: signNotification(raw, ts, SECRET) };
    const res = await handler(raw, goodHeaders);
    assert.equal(res.status, 202);
    assert.deepEqual(sent, [{ channelId: '123456789012345678', id: event.id }]);
    // Duplicate is rejected, not delivered twice.
    const dup = await handler(raw, goodHeaders);
    assert.equal(dup.status, 409);
    assert.equal(sent.length, 1);
    // Bad signature.
    const raw2 = JSON.stringify({ ...event, id: 'academic:second-event' });
    const bad = await handler(raw2, { [TIMESTAMP_HEADER]: String(ts), [SIGNATURE_HEADER]: '00'.repeat(32) });
    assert.equal(bad.status, 401);
    // No routed channel.
    const raw3 = JSON.stringify({ ...event, id: 'ctf:event-3', type: 'ctf' });
    const unrouted = await handler(raw3, { [TIMESTAMP_HEADER]: String(ts), [SIGNATURE_HEADER]: signNotification(raw3, ts, SECRET) });
    assert.equal(unrouted.status, 422);
    // Delivery failure is logged and returns 503 so the sender can retry.
    fail = true;
    const raw4 = JSON.stringify({ ...event, id: 'academic:event-4' });
    const failed = await handler(raw4, { [TIMESTAMP_HEADER]: String(ts), [SIGNATURE_HEADER]: signNotification(raw4, ts, SECRET) });
    assert.equal(failed.status, 503);
    assert.equal(store.hasDelivered('academic:event-4'), false);
    assert.ok(store.entries().some((r) => r.id === 'academic:event-4' && r.status === 'failed'));
    assert.ok(auditEvents.some((e) => e.eventName === 'notify.failed'));

    // Disabled endpoint when no secret is set.
    const disabled = createNotificationHandler({ config: { ...config, notifySecret: '' }, store, audit, send: async () => {} });
    const off = await disabled(raw, goodHeaders);
    assert.equal(off.status, 404);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
