import { Client, Events, GatewayIntentBits, REST, Routes, type TextChannel } from 'discord.js';
import { loadBotConfig } from './config.ts';
import { createAuditLogger } from './audit.ts';
import { createHealthServer } from './health.ts';
import { handleKhaosCommand, khaosCommand } from './commands.ts';
import { createNotificationHandler } from './notification-endpoint.ts';
import { NotificationStore } from '../../shared/contracts/notifications.ts';

const SERVICE = 'khaos-operations-bot';
const VERSION = '0.1.0';

async function main(): Promise<void> {
  const config = loadBotConfig();
  const audit = createAuditLogger(config.auditLogFile);
  const startedAt = Date.now();
  const client = new Client({ intents: [GatewayIntentBits.Guilds] });
  const store = new NotificationStore(config.notifyStoreFile);

  let discordReady = false;
  let shuttingDown = false;

  const log = (event: string, fields?: Record<string, unknown>) => {
    const line = JSON.stringify({ ts: new Date().toISOString(), level: 'info', service: SERVICE, event, ...(fields ?? {}) });
    process.stdout.write(`${line}\n`);
  };

  const notificationHandler = config.notifySecret
    ? createNotificationHandler({
        config,
        store,
        audit,
        send: async (channelId, event) => {
          const channel = await client.channels.fetch(channelId);
          if (!channel || !channel.isTextBased() || !('send' in channel)) throw new Error('Destination channel is not a text channel.');
          const text = channel as TextChannel;
          const message = await text.send({
            content: `**${event.title}**\n${event.body ? `${event.body}\n` : ''}${event.url}`,
            allowedMentions: { parse: [] },
          });
          if (!message) throw new Error('Discord did not accept the message.');
        },
      })
    : undefined;

  const health = createHealthServer({
    host: config.healthHost,
    port: config.healthPort,
    getStatus: () => ({
      ok: discordReady && !shuttingDown,
      service: SERVICE,
      version: VERSION,
      uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
      discordReady,
      guildId: config.guildId,
      notificationEndpoint: config.notifySecret ? 'enabled' : 'disabled',
    }),
    ...(notificationHandler ? { onNotification: notificationHandler } : {}),
    log,
  });

  health.listen(config.healthPort, config.healthHost, () => {
    log('health.listening', { host: config.healthHost, port: config.healthPort, notificationEndpoint: config.notifySecret ? 'enabled' : 'disabled' });
  });

  client.once(Events.ClientReady, async (ready) => {
    discordReady = true;
    audit.log('bot.ready', { user: ready.user.tag, userId: ready.user.id, guildId: config.guildId });
    try {
      const rest = new REST({ version: '10' }).setToken(config.token);
      await rest.put(Routes.applicationGuildCommands(config.clientId, config.guildId), { body: [khaosCommand.toJSON()] });
      audit.log('commands.registered', { command: 'khaos', guildId: config.guildId });
    } catch (err) {
      audit.log('commands.register-failed', { error: err instanceof Error ? err.message : 'unknown' });
    }
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isChatInputCommand()) return;
    if (interaction.commandName !== 'khaos') return;
    await handleKhaosCommand(interaction, { botConfig: config, client, audit, startedAt });
  });

  client.on(Events.Error, (err) => {
    audit.log('bot.client-error', { error: err.message });
  });
  client.on(Events.Warn, (message) => {
    audit.log('bot.warning', { message });
  });

  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    audit.log('bot.shutdown', { signal });
    health.close();
    try {
      await client.destroy();
    } catch {
      // Already destroyed.
    }
    process.exit(0);
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('unhandledRejection', (reason) => {
    audit.log('bot.unhandled-rejection', { reason: reason instanceof Error ? reason.message : String(reason) });
  });

  try {
    await client.login(config.token);
  } catch (err) {
    audit.log('bot.login-failed', { error: err instanceof Error ? err.message : 'unknown' });
    health.close();
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(`Bot failed to start: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
