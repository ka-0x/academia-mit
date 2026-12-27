import dotenv from 'dotenv';
import { join } from 'node:path';
import { discordRoot } from '../src/cli.ts';
import { HttpTransport } from '../src/transport.ts';

dotenv.config({ path: join(discordRoot, '.env') });

const token = (process.env.DISCORD_BOT_TOKEN ?? '').trim();
const guildId = (process.env.DISCORD_GUILD_ID ?? '').trim();

if (!token || !guildId) {
  throw new Error('Missing bot token or guild ID in discord/.env');
}

const transport = new HttpTransport({ token });
const [bot, roles] = await Promise.all([
  transport.getCurrentUser(),
  transport.listRoles(guildId),
]);

const member = await transport.getGuildMember(guildId, bot.id);

console.log('\nBOT MEMBER');
console.log('Username:', bot.id);
console.log('Role IDs:', member.roles);

console.log('\nGUILD ROLES (highest position first)');

const sorted = roles.slice().sort((a, b) => {
  if (a.position !== b.position) return b.position - a.position;
  return BigInt(a.id) < BigInt(b.id) ? -1 : 1;
});

for (const role of sorted) {
  const held = member.roles.includes(role.id);
  const isIntegration = role.managed === true && role.tags?.bot_id === bot.id;

  console.log({
    name: role.name,
    id: role.id,
    position: role.position,
    managed: role.managed ?? false,
    bot_id: role.tags?.bot_id ?? null,
    heldByBot: held,
    integrationRole: isIntegration,
    permissions: role.permissions,
  });
}

console.log('\nCUSTOM BOT ROLE');
const custom = roles.filter(r => r.name === 'Khaos Operations Bot');

if (custom.length === 0) {
  console.log('NOT FOUND');
} else {
  for (const role of custom) {
    console.log({
      name: role.name,
      position: role.position,
      heldByBot: member.roles.includes(role.id),
      managed: role.managed ?? false,
    });
  }
}
