import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

export const botRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export interface BotConfig {
  token: string;
  guildId: string;
  clientId: string;
  adminRoleIds: string[];
  auditChannelId: string | null;
  auditLogFile: string | null;
  healthHost: string;
  healthPort: number;
  notifyChannelMap: string | undefined;
  notifySecret: string;
  notifyStoreFile: string | undefined;
}

export function loadBotConfig(): BotConfig {
  dotenv.config({ path: join(botRoot, '.env') });
  const token = (process.env.DISCORD_BOT_TOKEN ?? '').trim();
  const guildId = (process.env.DISCORD_GUILD_ID ?? '').trim();
  const clientId = (process.env.DISCORD_CLIENT_ID ?? '').trim();
  if (!token) throw new Error('DISCORD_BOT_TOKEN is missing. Create discord/.env from discord/.env.example.');
  if (!/^\d{17,20}$/.test(guildId)) throw new Error('DISCORD_GUILD_ID must be the numeric KHAOS GROUP server ID.');
  if (!/^\d{17,20}$/.test(clientId)) throw new Error('DISCORD_CLIENT_ID must be the numeric Discord application ID.');
  const notifySecret = (process.env.DISCORD_NOTIFY_WEBHOOK_SECRET ?? '').trim();
  if (notifySecret && notifySecret.length < 32) throw new Error('DISCORD_NOTIFY_WEBHOOK_SECRET must be at least 32 characters when set.');
  const port = Number(process.env.BOT_HEALTH_PORT ?? '3001');
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('BOT_HEALTH_PORT must be a valid port.');
  return {
    token,
    guildId,
    clientId,
    adminRoleIds: (process.env.DISCORD_ADMIN_ROLE_IDS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    auditChannelId: (process.env.DISCORD_AUDIT_CHANNEL_ID ?? '').trim() || null,
    auditLogFile: (process.env.DISCORD_AUDIT_LOG_FILE ?? './data/audit.log').trim() || null,
    healthHost: (process.env.BOT_HEALTH_HOST ?? '0.0.0.0').trim() || '0.0.0.0',
    healthPort: port,
    notifyChannelMap: process.env.DISCORD_NOTIFY_CHANNEL_MAP?.trim() || undefined,
    notifySecret,
    notifyStoreFile: (process.env.DISCORD_NOTIFY_STORE_FILE ?? './data/notifications.json').trim() || undefined,
  };
}
