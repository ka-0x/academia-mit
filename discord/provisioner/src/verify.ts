import { PERMISSION_BITS, permissionsToBitfield } from '../../shared/contracts/permissions.ts';
import { channelViewRoles, type DiscordConfig } from './config.ts';
import { compareRolePosition, desiredOverwrites, evaluateRoleHierarchy, findBotIntegrationRole, getBotRoles, getHighestBotRole, type GuildChannel, type GuildOverwrite, type GuildRole, type GuildSnapshot } from './plan.ts';

export type CheckStatus = 'pass' | 'fail' | 'warn';

export interface VerificationCheck {
  id: string;
  area: 'guild' | 'roles' | 'categories' | 'channels' | 'permissions';
  resource: string;
  status: CheckStatus;
  detail: string;
}

export interface VerificationReport {
  generatedAt: string;
  guildId: string;
  guildName: string;
  configVersion: string;
  ok: boolean;
  counts: { pass: number; fail: number; warn: number; total: number };
  checks: VerificationCheck[];
  inventory: {
    expectedCategories: number;
    foundCategories: number;
    expectedChannels: number;
    foundChannels: number;
    expectedRoles: number;
    foundRoles: number;
    channelTypes: Record<string, { expected: number; found: number }>;
  };
}

const SIGNALS = { ViewChannel: PERMISSION_BITS.ViewChannel };

function hasAllow(allow: string | undefined, bit: bigint): boolean {
  try {
    return (BigInt(allow ?? '0') & bit) !== 0n;
  } catch {
    return false;
  }
}

function hasDeny(deny: string | undefined, bit: bigint): boolean {
  try {
    return (BigInt(deny ?? '0') & bit) !== 0n;
  } catch {
    return false;
  }
}

function overwriteFor(channel: GuildChannel, targetId: string): GuildOverwrite | undefined {
  return channel.permission_overwrites?.find((o) => o.id === targetId && o.type === 0);
}

/** Compare actual guild state with the configured desired state. Read-only. */
export function verifyGuild(config: DiscordConfig, snapshot: GuildSnapshot, guildName = ''): VerificationReport {
  const checks: VerificationCheck[] = [];
  const add = (id: string, area: VerificationCheck['area'], resource: string, status: CheckStatus, detail: string) => {
    checks.push({ id, area, resource, status, detail });
  };

  const roleByName = new Map<string, GuildRole[]>();
  for (const role of snapshot.roles) roleByName.set(role.name, [...(roleByName.get(role.name) ?? []), role]);
  const roleIdByName = new Map(snapshot.roles.map((r) => [r.name, r.id]));
  const rolesById = new Map(snapshot.roles.map((r) => [r.id, r]));

  const categories = snapshot.channels.filter((c) => c.type === 4);
  const nonCategories = snapshot.channels.filter((c) => c.type !== 4);
  const categoryByName = new Map<string, GuildChannel[]>();
  for (const cat of categories) categoryByName.set(cat.name, [...(categoryByName.get(cat.name) ?? []), cat]);
  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));
  // Channel names are unique per category, not globally (two configured names repeat).
  const channelsFor = (category: string, name: string): GuildChannel[] => {
    const id = (categoryByName.get(category) ?? [])[0]?.id;
    if (!id) return [];
    return nonCategories.filter((ch) => ch.parent_id === id && ch.name === name);
  };
  const configuredLocations = config.allChannelLocations;

  const p = config.permissions;

  // Guild-level checks.
  const hasAnnouncement = config.channels.some((c) => c.type === 'announcement');
  add(
    'guild.community-feature',
    'guild',
    'guild',
    hasAnnouncement && !snapshot.features.includes('COMMUNITY') ? 'fail' : 'pass',
    snapshot.features.includes('COMMUNITY')
      ? 'Community feature is enabled; announcement channels are supported.'
      : hasAnnouncement
        ? 'Community feature is disabled. Announcement channels cannot exist until Community is enabled.'
        : 'No announcement channels are configured.',
  );

  // Role checks.
  for (const role of config.roles) {
    const existing = roleByName.get(role.name) ?? [];
    if (existing.length === 0) {
      add(`role.exists.${role.name}`, 'roles', role.name, 'fail', `Role "${role.name}" is missing.`);
      continue;
    }
    if (existing.length > 1) {
      add(`role.unique.${role.name}`, 'roles', role.name, 'fail', `Role "${role.name}" exists ${existing.length} times.`);
      continue;
    }
    const current = existing[0] as GuildRole;
    add(`role.exists.${role.name}`, 'roles', role.name, 'pass', 'Role exists.');
    const desiredPerms = permissionsToBitfield(role.permissions).toString();
    add(
      `role.permissions.${role.name}`,
      'roles',
      role.name,
      current.permissions === desiredPerms ? 'pass' : 'fail',
      current.permissions === desiredPerms ? 'Role guild permissions match.' : `Role permissions differ (found ${current.permissions}, expected ${desiredPerms}).`,
    );
    if (role.kind === 'bot') {
      const admin = hasAllow(current.permissions, PERMISSION_BITS.Administrator);
      add('role.bot.no-admin', 'roles', role.name, admin ? 'fail' : 'pass', admin ? 'Bot role has Administrator permission.' : 'Bot role does not have Administrator permission.');
    }
    const fieldDrift: string[] = [];
    if (current.color !== role.color) fieldDrift.push('color');
    if (current.hoist !== role.hoist) fieldDrift.push('hoist');
    if (current.mentionable !== role.mentionable) fieldDrift.push('mentionable');
    add(`role.fields.${role.name}`, 'roles', role.name, fieldDrift.length ? 'fail' : 'pass', fieldDrift.length ? `Field drift: ${fieldDrift.join(', ')}.` : 'Role appearance matches.');
  }
  // Bot identity, real integration role, and custom bot role checks.
  const botRoles = getBotRoles(snapshot);
  const identityOk = Boolean(snapshot.botUserId) && Array.isArray(snapshot.botRoleIds);
  add('role.bot.identity', 'roles', 'bot identity', identityOk ? 'pass' : 'fail', identityOk ? 'Bot user ID and guild member role list were read.' : 'Bot user ID or guild member role list is missing.');
  const integration = findBotIntegrationRole(snapshot);
  add(
    'role.bot.integration',
    'roles',
    'integration-managed role',
    integration.role ? 'pass' : 'fail',
    integration.role ? `Identified integration-managed role "${integration.role.name}" from bot_id metadata.` : integration.error ?? 'The bot integration-managed role was not identified.',
  );
  const highest = getHighestBotRole(snapshot);
  add('role.bot.highest', 'roles', 'highest bot role', highest ? 'pass' : 'fail', highest ? `The highest bot role is "${highest.name}" at position ${highest.position}.` : 'The bot member has no roles.');
  const customBotRole = (roleByName.get(p.botRole) ?? [])[0];
  const holdsCustom = Boolean(customBotRole && snapshot.botRoleIds?.includes(customBotRole.id));
  add(
    'role.bot.custom-role',
    'roles',
    p.botRole,
    holdsCustom ? 'pass' : 'fail',
    holdsCustom ? `Bot member holds the custom role "${p.botRole}".` : `Bot member does not hold the custom role "${p.botRole}". Assign it to the bot.`,
  );
  const botAdminRoles = botRoles.filter((role) => hasAllow(role.permissions, PERMISSION_BITS.Administrator));
  add(
    'role.bot.actual.no-admin',
    'roles',
    'bot roles',
    botAdminRoles.length === 0 ? 'pass' : 'fail',
    botAdminRoles.length === 0 ? 'No role held by the bot has Administrator permission.' : `Bot role(s) with Administrator permission: ${botAdminRoles.map((role) => role.name).join(', ')}.`,
  );

  const hierarchy = evaluateRoleHierarchy(config, snapshot);
  const managedPositions = config.roles
    .map((r) => ({ role: r, current: (roleByName.get(r.name) ?? [])[0] }))
    .filter((x): x is { role: (typeof config.roles)[number]; current: GuildRole } => Boolean(x.current && (roleByName.get(x.role.name) ?? []).length === 1))
    .sort((a, b) => compareRolePosition(b.current, a.current));
  const expectedOrder = config.roles.slice().sort((a, b) => a.rank - b.rank).map((r) => r.name);
  const actualOrder = managedPositions.map((x) => x.role.name);
  const orderOk = JSON.stringify(actualOrder) === JSON.stringify(expectedOrder);
  const hierarchyOk = hierarchy.state === 'ready' && orderOk;
  const hierarchyDetail = hierarchyOk
    ? 'Managed roles follow the configured hierarchy, the bot role is above them, and role positions are safe.'
    : `${orderOk ? '' : `Configured order: ${expectedOrder.join(' > ')}. Current order: ${actualOrder.join(' > ')}. `}${[...hierarchy.actions, ...hierarchy.issues.map((issue) => issue.message)].join(' ')}`.trim();
  add('roles.hierarchy', 'roles', 'role hierarchy', hierarchyOk ? 'pass' : 'fail', hierarchyDetail);
  add(
    'roles.hierarchy.readiness',
    'roles',
    'role hierarchy readiness',
    hierarchy.state === 'ready' ? 'pass' : 'fail',
    hierarchy.state === 'ready' ? `Role hierarchy is ready (${hierarchy.state}).` : `Role hierarchy state is "${hierarchy.state}". ${[...hierarchy.actions, ...hierarchy.issues.map((issue) => issue.message)].join(' ')}`.trim(),
  );

  // Category checks.
  const expectedTypes: Record<string, { expected: number; found: number }> = { text: { expected: 0, found: 0 }, forum: { expected: 0, found: 0 }, announcement: { expected: 0, found: 0 }, voice: { expected: 0, found: 0 } };
  for (const cat of config.categories) {
    const existing = categoryByName.get(cat.name) ?? [];
    if (existing.length === 0) {
      add(`category.${cat.name}`, 'categories', cat.name, 'fail', 'Category is missing.');
    } else if (existing.length > 1) {
      add(`category.${cat.name}`, 'categories', cat.name, 'fail', `Category exists ${existing.length} times.`);
    } else {
      add(`category.${cat.name}`, 'categories', cat.name, 'pass', 'Category exists.');
    }
  }
  const configuredCategoryNames = config.allCategoryNames;
  for (const cat of categories) {
    if (!configuredCategoryNames.has(cat.name)) {
      add(`category.unmanaged.${cat.name}`, 'categories', cat.name, 'warn', 'Category exists on the server but is not managed by this configuration. It is left untouched.');
    }
  }

  // Channel checks.
  for (const channel of config.channels) {
    const existing = channelsFor(channel.category, channel.name);
    const typeCount = expectedTypes[channel.type] ?? (expectedTypes[channel.type] = { expected: 0, found: 0 });
    typeCount.expected += 1;
    const resource = `${channel.category} / ${channel.name}`;
    if (existing.length === 0) {
      add(`channel.exists.${channel.name}`, 'channels', resource, 'fail', 'Channel is missing.');
      continue;
    }
    if (existing.length > 1) {
      add(`channel.unique.${channel.name}`, 'channels', resource, 'fail', `Channel name exists ${existing.length} times.`);
      continue;
    }
    const current = existing[0] as GuildChannel;
    typeCount.found += 1;
    const typeOk = current.type === channel.discordType;
    add(`channel.type.${channel.name}`, 'channels', resource, typeOk ? 'pass' : 'fail', typeOk ? `Type matches (${channel.type}).` : `Type ${current.type} found, expected ${channel.discordType} (${channel.type}).`);
    const parentExpected = (categoryByName.get(channel.category) ?? [])[0];
    const parentOk = Boolean(parentExpected && current.parent_id === parentExpected.id);
    add(`channel.parent.${channel.name}`, 'channels', resource, parentOk ? 'pass' : 'fail', parentOk ? 'Parent category is correct.' : 'Parent category is incorrect or the category is missing.');
    if (channel.type !== 'voice') {
      const topicOk = (current.topic ?? '') === channel.topic;
      add(`channel.topic.${channel.name}`, 'channels', resource, topicOk ? 'pass' : 'fail', topicOk ? 'Description and instructions match configuration.' : 'Topic differs from configuration. Run update to apply.');
    }
  }
  for (const ch of nonCategories) {
    const parentName = ch.parent_id ? categoryNameById.get(ch.parent_id) ?? '' : '';
    const configured = configuredLocations.has(`${parentName}|${ch.name}`);
    if (!configured) add(`channel.unmanaged.${parentName}/${ch.name}`, 'channels', ch.name, 'warn', 'Channel exists on the server but is not managed by this configuration. It is left untouched.');
  }

  // Permission checks.
  for (const channel of config.channels) {
    const existing = channelsFor(channel.category, channel.name);
    if (existing.length !== 1) continue;
    const current = existing[0] as GuildChannel;
    const resource = `${channel.category} / ${channel.name}`;
    const desired = desiredOverwrites(config, channel);
    let mismatch = 0;
    for (const ow of desired) {
      const targetId = ow.targetName === '@everyone' ? snapshot.guildId : roleIdByName.get(ow.targetName);
      if (!targetId) {
        // Role missing is already reported under roles; still flag the permission gap.
        add(`perm.${channel.name}.${ow.targetName}`, 'permissions', resource, 'fail', `Role "${ow.targetName}" is missing; overwrite cannot be verified.`);
        mismatch += 1;
        continue;
      }
      const actual = overwriteFor(current, targetId);
      const ok = Boolean(actual && actual.allow === ow.allow && actual.deny === ow.deny);
      if (!ok) mismatch += 1;
      add(
        `perm.${channel.name}.${ow.targetName}`,
        'permissions',
        resource,
        ok ? 'pass' : 'fail',
        ok ? `Overwrite for ${ow.targetName} matches.` : `Overwrite for ${ow.targetName} differs (allow/deny mismatch). Run update to apply.`,
      );
    }
    add(
      `perm.summary.${channel.name}`,
      'permissions',
      resource,
      mismatch === 0 ? 'pass' : 'fail',
      mismatch === 0 ? 'All configured overwrites match.' : `${mismatch} configured overwrite(s) differ.`,
    );

    // Unexpected viewers: any current overwrite that grants ViewChannel must be in the allowed set.
    const isCommunity = channel.category === p.communityCategory;
    if (!isCommunity) {
      const allowedNames = new Set<string>(channelViewRoles(p, channel.category, channel.name) ?? p.categoryView[channel.category] ?? []);
      allowedNames.add(p.botRole);
      for (const ow of current.permission_overwrites ?? []) {
        if (ow.type !== 0) continue;
        if (!hasAllow(ow.allow, SIGNALS.ViewChannel)) continue;
        const roleName = ow.id === snapshot.guildId ? '@everyone' : rolesById.get(ow.id)?.name;
        if (roleName === '@everyone') {
          add(`perm.${channel.name}.everyone-view`, 'permissions', resource, 'fail', '@everyone is granted ViewChannel on an internal channel.');
        } else if (roleName && !allowedNames.has(roleName)) {
          const confidential = p.confidentialChannels.includes(channel.name) || p.confidentialChannels.includes(`${channel.category}/${channel.name}`);
          add(
            `perm.${channel.name}.unexpected-viewer.${roleName}`,
            'permissions',
            resource,
            confidential ? 'fail' : 'fail',
            `Role "${roleName}" has ViewChannel but is not in the allowed list${confidential ? ' (confidential channel)' : ''}. Remove this overwrite manually or review it.`,
          );
        }
      }
    } else {
      const everyone = overwriteFor(current, snapshot.guildId);
      const communityViewOk = Boolean(everyone && hasAllow(everyone.allow, SIGNALS.ViewChannel));
      add(`perm.${channel.name}.community-view`, 'permissions', resource, communityViewOk ? 'pass' : 'fail', communityViewOk ? '@everyone can view the community channel.' : '@everyone must be able to view community channels.');
    }
  }

  // Community isolation: community roles must never receive ViewChannel on internal channels.
  const internalChannels = config.channels.filter((c) => c.category !== p.communityCategory);
  let leaks = 0;
  for (const channel of internalChannels) {
    const current = channelsFor(channel.category, channel.name)[0];
    if (!current) continue;
    for (const roleName of [...p.communityRoles, 'Community Member', 'External Collaborator']) {
      const roleId = roleIdByName.get(roleName);
      if (!roleId) continue;
      const ow = overwriteFor(current, roleId);
      if (ow && hasAllow(ow.allow, SIGNALS.ViewChannel)) {
        leaks += 1;
        add(`isolation.${roleName}.${channel.name}`, 'permissions', channel.name, 'fail', `Community role "${roleName}" can view internal channel "${channel.name}".`);
      }
    }
  }
  add('isolation.community', 'permissions', 'community isolation', leaks === 0 ? 'pass' : 'fail', leaks === 0 ? 'No community role has ViewChannel on an internal channel.' : `${leaks} community access leak(s) found.`);

  // Confidential channels: no community or @everyone view.
  for (const confidentialCfg of config.channels.filter((c) => p.confidentialChannels.includes(c.name) || p.confidentialChannels.includes(`${c.category}/${c.name}`))) {
    const channelName = confidentialCfg.name;
    const current = channelsFor(confidentialCfg.category, channelName)[0];
    if (!current) continue;
    const everyone = overwriteFor(current, snapshot.guildId);
    const everyoneDenied = !everyone || hasDeny(everyone.deny, SIGNALS.ViewChannel);
    let ok = everyoneDenied;
    if (!everyoneDenied) ok = false;
    const allowed = new Set<string>(channelViewRoles(p, confidentialCfg.category, channelName) ?? p.categoryView[confidentialCfg.category] ?? []);
    allowed.add(p.botRole);
    for (const ow of current.permission_overwrites ?? []) {
      if (ow.type !== 0 || !hasAllow(ow.allow, SIGNALS.ViewChannel)) continue;
      const roleName = ow.id === snapshot.guildId ? '@everyone' : rolesById.get(ow.id)?.name;
      if (roleName === '@everyone' || (roleName && !allowed.has(roleName))) ok = false;
    }
    add(
      `confidential.${channelName}`,
      'permissions',
      channelName,
      ok ? 'pass' : 'fail',
      ok ? `Confidential channel "${confidentialCfg.category}/${channelName}" is restricted to the allowed roles.` : `Confidential channel "${confidentialCfg.category}/${channelName}" has an access leak. Review overwrites.`,
    );
  }

  const counts = {
    pass: checks.filter((c) => c.status === 'pass').length,
    fail: checks.filter((c) => c.status === 'fail').length,
    warn: checks.filter((c) => c.status === 'warn').length,
    total: checks.length,
  };
  const expectedChannels = config.channels.length;
  const foundChannels = config.channels.filter((c) => channelsFor(c.category, c.name).length === 1).length;
  const expectedRoles = config.roles.length;
  const foundRoles = config.roles.filter((r) => (roleByName.get(r.name) ?? []).length === 1).length;
  return {
    generatedAt: new Date().toISOString(),
    guildId: snapshot.guildId,
    guildName,
    configVersion: '1',
    ok: counts.fail === 0,
    counts,
    checks,
    inventory: {
      expectedCategories: config.categories.length,
      foundCategories: config.categories.filter((c) => (categoryByName.get(c.name) ?? []).length === 1).length,
      expectedChannels,
      foundChannels,
      expectedRoles,
      foundRoles,
      channelTypes: expectedTypes,
    },
  };
}
