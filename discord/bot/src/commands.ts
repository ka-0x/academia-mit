import { EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder, type ChatInputCommandInteraction, type Client } from 'discord.js';
import { loadConfig } from '../../provisioner/src/config.ts';
import { fetchSnapshot, HttpTransport } from '../../provisioner/src/transport.ts';
import { verifyGuild } from '../../provisioner/src/verify.ts';
import type { BotConfig } from './config.ts';
import type { AuditLogger } from './audit.ts';

export const khaosCommand = new SlashCommandBuilder()
  .setName('khaos')
  .setDescription('Khaos Group operations commands (administrators only)')
  .addSubcommand((sub) => sub.setName('status').setDescription('Show bot and KHAOS GROUP server status'))
  .addSubcommand((sub) => sub.setName('verify').setDescription('Run a read-only server configuration check'))
  .addSubcommand((sub) => sub.setName('config').setDescription('Show the active Discord configuration summary'));

export interface CommandContext {
  botConfig: BotConfig;
  client: Client;
  audit: AuditLogger;
  startedAt: number;
}

export function isAdministrator(interaction: ChatInputCommandInteraction, botConfig: BotConfig): boolean {
  if (!interaction.inGuild()) return false;
  if (botConfig.adminRoleIds.length > 0 && interaction.member && 'roles' in interaction.member) {
    const roles = interaction.member.roles;
    const memberRoles = Array.isArray(roles) ? roles : roles.cache.map((r) => r.id);
    if (memberRoles.some((id: string) => botConfig.adminRoleIds.includes(id))) return true;
  }
  return Boolean(interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild));
}

const RED = 0xaa2222;
const GOLD = 0xd9a441;
const GREEN = 0x2e7d32;

export async function handleKhaosCommand(interaction: ChatInputCommandInteraction, ctx: CommandContext): Promise<void> {
  const user = `${interaction.user.username} (${interaction.user.id})`;
  const sub = interaction.options.getSubcommand(true);
  if (!isAdministrator(interaction, ctx.botConfig)) {
    ctx.audit.log('command.denied', { command: `khaos ${sub}`, user, guildId: interaction.guildId });
    await interaction.reply({ content: 'This command is restricted to Khaos Group administrators.', ephemeral: true });
    return;
  }
  await interaction.deferReply({ ephemeral: true });
  ctx.audit.log('command.used', { command: `khaos ${sub}`, user, guildId: interaction.guildId });
  try {
    if (sub === 'status') {
      const guild = interaction.guild;
      const channels = guild ? await guild.channels.fetch() : null;
      const roles = guild ? await guild.roles.fetch() : null;
      const embed = new EmbedBuilder()
        .setTitle('KHAOS GROUP — operations status')
        .setColor(GOLD)
        .addFields(
          { name: 'Bot', value: ctx.client.isReady() ? 'Online' : 'Starting', inline: true },
          { name: 'Uptime', value: `${Math.floor((Date.now() - ctx.startedAt) / 1000)} s`, inline: true },
          { name: 'Latency', value: `${Math.max(0, Math.round(ctx.client.ws.ping))} ms`, inline: true },
          { name: 'Guild', value: guild ? `${guild.name} (${guild.id})` : ctx.botConfig.guildId, inline: false },
          { name: 'Channels', value: channels ? String(channels.filter((c) => c !== null).size) : 'Unavailable', inline: true },
          { name: 'Roles', value: roles ? String(roles.size) : 'Unavailable', inline: true },
        )
        .setFooter({ text: 'Read-only status. No website dependency.' });
      await interaction.editReply({ embeds: [embed] });
      return;
    }

    if (sub === 'config') {
      const config = loadConfig();
      const channelCounts = config.channels.reduce<Record<string, number>>((acc, c) => {
        acc[c.type] = (acc[c.type] ?? 0) + 1;
        return acc;
      }, {});
      const embed = new EmbedBuilder()
        .setTitle('Khaos Discord configuration')
        .setColor(GOLD)
        .addFields(
          { name: 'Categories', value: String(config.categories.length), inline: true },
          { name: 'Channels', value: String(config.channels.length), inline: true },
          { name: 'Roles', value: String(config.roles.length), inline: true },
          { name: 'Channel types', value: Object.entries(channelCounts).map(([k, v]) => `${k}: ${v}`).join(', ') || 'none', inline: false },
          { name: 'Notification endpoint', value: ctx.botConfig.notifySecret ? 'Enabled' : 'Disabled (expected until integration phase)', inline: false },
        );
      await interaction.editReply({ embeds: [embed] });
      return;
    }

    if (sub === 'verify') {
      const config = loadConfig();
      const transport = new HttpTransport({ token: ctx.botConfig.token });
      const snapshot = await fetchSnapshot(transport, ctx.botConfig.guildId);
      const guild = await transport.getGuild(ctx.botConfig.guildId);
      const report = verifyGuild(config, snapshot, guild.name);
      const failed = report.checks.filter((c) => c.status === 'fail').slice(0, 8);
      const embed = new EmbedBuilder()
        .setTitle(`Verification: ${report.ok ? 'PASS' : 'FAIL'}`)
        .setColor(report.ok ? GREEN : RED)
        .addFields(
          { name: 'Checks', value: `${report.counts.pass} passed, ${report.counts.fail} failed, ${report.counts.warn} warnings`, inline: false },
          { name: 'Inventory', value: `Categories ${report.inventory.foundCategories}/${report.inventory.expectedCategories}, channels ${report.inventory.foundChannels}/${report.inventory.expectedChannels}, roles ${report.inventory.foundRoles}/${report.inventory.expectedRoles}`, inline: false },
        );
      if (failed.length > 0) {
        embed.addFields({ name: 'First failures', value: failed.map((c) => `• ${c.id}: ${c.detail}`).join('\n').slice(0, 1024) });
      }
      embed.setFooter({ text: 'Read-only check. Run provision:report for the full report file.' });
      await interaction.editReply({ embeds: [embed] });
      ctx.audit.log('command.verify-result', { ok: report.ok, failed: report.counts.fail, warnings: report.counts.warn, user });
      return;
    }

    await interaction.editReply({ content: 'Unknown subcommand.' });
  } catch (err) {
    ctx.audit.log('command.error', { command: `khaos ${sub}`, user, error: err instanceof Error ? err.message : 'unknown' });
    await interaction.editReply({ content: `Command failed: ${err instanceof Error ? err.message : 'unexpected error'}` });
  }
}
