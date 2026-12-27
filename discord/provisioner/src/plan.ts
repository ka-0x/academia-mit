import { PERMISSION_BITS, hasPermission, isPermissionName, permissionsToBitfield } from '../../shared/contracts/permissions.ts';
import { channelViewRoles, type DiscordConfig, type ChannelConfig, type RoleConfig } from './config.ts';

/** Current Discord guild state, as returned by the REST API. */
export interface GuildRole {
  id: string;
  name: string;
  permissions: string;
  color: number;
  hoist: boolean;
  mentionable: boolean;
  position: number;
  managed?: boolean;
  tags?: {
    bot_id?: string;
    integration_id?: string;
    premium_subscriber?: null;
    [key: string]: unknown;
  };
}

export interface GuildOverwrite {
  id: string;
  type: number; // 0 = role, 1 = member
  allow: string;
  deny: string;
}

export interface GuildChannel {
  id: string;
  type: number;
  name: string;
  parent_id: string | null;
  topic?: string | null;
  position: number;
  permission_overwrites?: GuildOverwrite[];
}

export interface GuildSnapshot {
  guildId: string;
  features: string[];
  roles: GuildRole[];
  channels: GuildChannel[];
  botUserId?: string;
  botRoleIds?: string[];
}

export interface DesiredOverwrite {
  targetName: string; // role name or "@everyone"
  allow: string;
  deny: string;
}

export interface DesiredChannelSpec {
  channel: ChannelConfig;
  parentName: string;
  position: number;
  overwrites: DesiredOverwrite[];
}

export interface RoleUpdate {
  role: GuildRole;
  config: RoleConfig;
  fields: { permissions?: string; color?: number; hoist?: boolean; mentionable?: boolean };
}

export interface ChannelFieldUpdate {
  id: string;
  name: string;
  parent_id?: string;
  topic?: string;
}

export interface OverwriteUpdate {
  channelId: string;
  channelName: string;
  targetName: string;
  targetId: string;
  allow: string;
  deny: string;
}

export interface PlanConflict {
  kind: 'channel-type' | 'duplicate-channel' | 'duplicate-role' | 'missing-community' | 'unmanaged';
  resource: string;
  message: string;
}

export interface ProvisionPlan {
  roleCreates: RoleConfig[];
  roleUpdates: RoleUpdate[];
  rolePositions: { name: string; id: string; position: number }[];
  categoryCreates: { name: string; description: string; position: number }[];
  categoryUpdates: { id: string; name: string; topic?: string }[];
  channelCreates: DesiredChannelSpec[];
  channelUpdates: ChannelFieldUpdate[];
  overwriteUpdates: OverwriteUpdate[];
  conflicts: PlanConflict[];
}

export type RoleHierarchyState = 'ready' | 'bootstrap_required' | 'hierarchy_required' | 'blocked';

export interface RoleHierarchyIssue {
  state: Exclude<RoleHierarchyState, 'ready'>;
  kind: string;
  resource: string;
  message: string;
}

export interface RoleHierarchyResult {
  state: RoleHierarchyState;
  issues: RoleHierarchyIssue[];
  actions: string[];
  desiredPositions: { name: string; id: string; position: number }[];
  integrationRoleId?: string;
  highestRoleId?: string;
  customBotRoleId?: string;
}

/** Compare two roles by Discord hierarchy. Positive when `a` is higher than `b`. */
export function compareRolePosition(a: GuildRole, b: GuildRole): number {
  if (a.position !== b.position) return a.position - b.position;
  try {
    const aId = BigInt(a.id);
    const bId = BigInt(b.id);
    if (aId === bId) return 0;
    // Discord sorts roles that share a position by age: the older role (smaller id) is higher.
    return aId < bId ? 1 : -1;
  } catch {
    if (a.id === b.id) return 0;
    return a.id < b.id ? 1 : -1;
  }
}

/** Roles that the bot member actually holds, resolved against the guild role list. */
export function getBotRoles(snapshot: GuildSnapshot): GuildRole[] {
  const ids = new Set(snapshot.botRoleIds ?? []);
  return snapshot.roles.filter((role) => ids.has(role.id));
}

/** Find the bot's own integration-managed role from reliable role metadata. Never guess by display name. */
export function findBotIntegrationRole(snapshot: GuildSnapshot): { role?: GuildRole; error?: string } {
  if (!snapshot.botUserId) {
    return { error: 'Bot user ID is missing from the snapshot. The provisioner cannot identify the bot integration role.' };
  }
  if (!Array.isArray(snapshot.botRoleIds)) {
    return { error: 'The bot guild member record is missing from the snapshot. The provisioner cannot read the bot role list.' };
  }
  const botRoles = getBotRoles(snapshot);
  if (botRoles.length === 0) {
    return { error: 'The bot guild member has no roles in this server.' };
  }
  const matches = botRoles.filter((role) => role.managed === true && role.tags?.bot_id === snapshot.botUserId);
  if (matches.length === 0) {
    return { error: 'The bot integration-managed role could not be identified from bot_id metadata. Do not guess by name; check that the bot member and managed role are returned by Discord.' };
  }
  if (matches.length > 1) {
    return { error: `Multiple integration-managed roles match the bot user ID: ${matches.map((role) => role.name).join(', ')}. Resolve this ambiguity manually.` };
  }
  return { role: matches[0] };
}

/** The bot's highest role, using Discord's position and tie-break order. */
export function getHighestBotRole(snapshot: GuildSnapshot): GuildRole | undefined {
  const roles = getBotRoles(snapshot);
  if (roles.length === 0) return undefined;
  return roles.slice().sort(compareRolePosition).at(-1);
}

/** Guild-level permissions held by the bot, including the @everyone role and all bot member roles. */
export function botGuildPermissions(snapshot: GuildSnapshot): bigint {
  let bits = 0n;
  const everyone = snapshot.roles.find((role) => role.id === snapshot.guildId);
  for (const role of [everyone, ...getBotRoles(snapshot)]) {
    if (!role) continue;
    try {
      bits |= BigInt(role.permissions || '0');
    } catch {
      // Ignore malformed permission values; missing permissions are reported later.
    }
  }
  return bits;
}

function requiredPermissionNames(config: DiscordConfig, full: boolean): string[] {
  const names = new Set<string>(['ManageRoles']);
  for (const role of config.roles) {
    for (const name of role.permissions) names.add(name);
  }
  if (full) names.add('ManageChannels');
  return [...names];
}

/**
 * Evaluate bot identity, integration role, permissions and role-position safety.
 * Pure and deterministic. No side effects.
 */
export function evaluateRoleHierarchy(config: DiscordConfig, snapshot: GuildSnapshot): RoleHierarchyResult {
  const issues: RoleHierarchyIssue[] = [];
  const actions: string[] = [];
  const addIssue = (state: Exclude<RoleHierarchyState, 'ready'>, kind: string, resource: string, message: string, action?: string) => {
    issues.push({ state, kind, resource, message });
    if (action && !actions.includes(action)) actions.push(action);
  };

  const roleByName = new Map<string, GuildRole[]>();
  for (const role of snapshot.roles) {
    roleByName.set(role.name, [...(roleByName.get(role.name) ?? []), role]);
  }

  // Duplicate configured role names are ambiguous and block provisioning.
  for (const role of config.roles) {
    const list = roleByName.get(role.name) ?? [];
    if (list.length > 1) {
      addIssue('blocked', 'duplicate-role', role.name, `Multiple roles named "${role.name}" exist. Resolve manually; the provisioner will not pick one.`);
    }
  }

  if (!snapshot.botUserId) {
    addIssue('blocked', 'bot-identity', 'bot user', 'The authenticated bot user ID is missing. The provisioner cannot identify the bot member or its roles.');
  }
  if (!Array.isArray(snapshot.botRoleIds)) {
    addIssue('blocked', 'bot-member', 'bot member', 'The bot guild member record or role list is missing. The provisioner cannot continue without it.');
  }
  if (!snapshot.botUserId || !Array.isArray(snapshot.botRoleIds)) {
    return { state: 'blocked', issues, actions: [], desiredPositions: [] };
  }

  const botRoles = getBotRoles(snapshot);
  if (botRoles.length === 0) {
    addIssue('blocked', 'missing-bot-role', 'bot member', 'The bot guild member has no roles in this server. Check that the bot is a member and that role data is complete.');
    return { state: 'blocked', issues, actions: [], desiredPositions: [] };
  }

  const integration = findBotIntegrationRole(snapshot);
  if (!integration.role) {
    addIssue('blocked', 'bot-integration-role', 'integration-managed role', integration.error ?? 'The bot integration-managed role could not be identified.');
    return { state: 'blocked', issues, actions: [], desiredPositions: [] };
  }
  const integrationRole = integration.role;

  const highestRole = getHighestBotRole(snapshot);
  if (!highestRole) {
    addIssue('blocked', 'bot-highest-role', 'bot member', 'The bot has no highest role. Add the bot member roles and run again.');
    return { state: 'blocked', issues, actions: [], desiredPositions: [] };
  }

  // No bot role may have Administrator. Do not assume that an integration role is safe.
  for (const role of botRoles) {
    let bits = 0n;
    try {
      bits = BigInt(role.permissions || '0');
    } catch {
      bits = 0n;
    }
    if ((bits & PERMISSION_BITS.Administrator) !== 0n) {
      addIssue('blocked', 'bot-admin', role.name, `Bot role "${role.name}" has Administrator permission. Remove it before provisioning.`);
    }
  }

  // A configured role that is managed by Discord cannot be edited or moved automatically.
  for (const role of config.roles) {
    const list = roleByName.get(role.name) ?? [];
    if (list.length === 1 && list[0]?.managed === true) {
      addIssue('blocked', 'managed-role', role.name, `Configured role "${role.name}" is managed by an integration. The provisioner will not edit or move a managed role.`);
    }
  }

  const missingRoles = config.roles.filter((role) => (roleByName.get(role.name) ?? []).length === 0);

  // Check bot permissions. Bootstrap only needs role-management permissions; full provisioning also needs channel management.
  const botPermissions = botGuildPermissions(snapshot);
  const required = requiredPermissionNames(config, missingRoles.length === 0);
  const missingPermissions = required.filter((name) => !isPermissionName(name) || !hasPermission(botPermissions, name));
  if (missingPermissions.length > 0) {
    addIssue('blocked', 'bot-permissions', 'bot', `The bot is missing required permissions: ${missingPermissions.join(', ')}. Update the bot integration role permissions and run again.`);
  }

  if (issues.some((issue) => issue.state === 'blocked')) {
    return {
      state: 'blocked',
      issues,
      actions: [],
      desiredPositions: [],
      integrationRoleId: integrationRole.id,
      highestRoleId: highestRole.id,
    };
  }

  // Stage 1: missing roles must be created before an administrator can position the bot role above them.
  if (missingRoles.length > 0) {
    const moveMessage = `Move the integration-managed bot role "${integrationRole.name}" above all configured roles in Discord Server Settings > Roles, if Discord permits it.`;
    const assignMessage = `Assign the custom "${config.permissions.botRole}" role to the bot member.`;
    const adminMessage = 'Ensure no bot role has Administrator permission.';
    const rerunMessage = 'Run provisioning again to continue.';
    addIssue('bootstrap_required', 'missing-roles', 'roles', `Missing configured roles: ${missingRoles.map((role) => role.name).join(', ')}.`, moveMessage);
    if (!actions.includes(assignMessage)) actions.push(assignMessage);
    if (!actions.includes(adminMessage)) actions.push(adminMessage);
    if (!actions.includes(rerunMessage)) actions.push(rerunMessage);
    return {
      state: 'bootstrap_required',
      issues,
      actions,
      desiredPositions: [],
      integrationRoleId: integrationRole.id,
      highestRoleId: highestRole.id,
    };
  }

  // Stage 2: all configured roles exist. Check the custom bot role assignment and hierarchy.
  const customBotRoleList = roleByName.get(config.permissions.botRole) ?? [];
  const customBotRole = customBotRoleList[0];
  if (!customBotRole || customBotRoleList.length !== 1) {
    addIssue('blocked', 'custom-bot-role', config.permissions.botRole, `Configured bot role "${config.permissions.botRole}" is missing or ambiguous. Resolve it before provisioning.`);
    return { state: 'blocked', issues, actions: [], desiredPositions: [], integrationRoleId: integrationRole.id, highestRoleId: highestRole.id };
  }

  const configuredRoles = config.roles.map((role) => ({ cfg: role, current: (roleByName.get(role.name) ?? [])[0] as GuildRole }));

  if (!snapshot.botRoleIds.includes(customBotRole.id)) {
    addIssue(
      'hierarchy_required',
      'missing-bot-role-assignment',
      customBotRole.name,
      `The bot member does not hold the custom role "${customBotRole.name}". Assign this role to the bot member in Discord, then run provisioning again.`,
      `Assign the custom "${config.permissions.botRole}" role to the bot member.`,
    );
  }

  const integrationBelow = configuredRoles.filter((entry) => compareRolePosition(integrationRole, entry.current) <= 0);
  if (integrationBelow.length > 0) {
    addIssue(
      'hierarchy_required',
      'integration-below',
      integrationRole.name,
      `The integration-managed role "${integrationRole.name}" is not above these configured roles: ${integrationBelow.map((entry) => entry.cfg.name).join(', ')}. Move it above all configured roles in Discord Server Settings > Roles, then run provisioning again.`,
      `Move the integration-managed role "${integrationRole.name}" above all configured roles in Discord Server Settings > Roles, if Discord permits it.`,
    );
  }

  if (highestRole.id !== integrationRole.id) {
    const highestBelow = configuredRoles.filter((entry) => compareRolePosition(highestRole, entry.current) <= 0);
    if (highestBelow.length > 0) {
      addIssue(
        'hierarchy_required',
        'bot-highest-below',
        highestRole.name,
        `The bot's highest role "${highestRole.name}" is not above these configured roles: ${highestBelow.map((entry) => entry.cfg.name).join(', ')}.`,
      );
    }
  }

  if (issues.some((issue) => issue.state === 'hierarchy_required')) {
    return {
      state: 'hierarchy_required',
      issues,
      actions,
      desiredPositions: [],
      integrationRoleId: integrationRole.id,
      highestRoleId: highestRole.id,
      customBotRoleId: customBotRole.id,
    };
  }

  // Plan positions only in free slots strictly below both the bot's highest role and its integration role.
  const maxBelow = Math.min(highestRole.position, integrationRole.position) - 1;
  if (maxBelow < 1) {
    const message = `No role position is available below the bot's highest role "${highestRole.name}" (position ${highestRole.position}) and integration role "${integrationRole.name}" (position ${integrationRole.position}). Move the integration role above the configured roles in Discord, then run provisioning again.`;
    addIssue('hierarchy_required', 'position-collision', 'role hierarchy', message, message);
    return { state: 'hierarchy_required', issues, actions, desiredPositions: [], integrationRoleId: integrationRole.id, highestRoleId: highestRole.id, customBotRoleId: customBotRole.id };
  }

  const configuredIds = new Set(configuredRoles.map((entry) => entry.current.id));
  const unmanagedPositions = new Set<number>();
  for (const role of snapshot.roles) {
    if (role.id === snapshot.guildId) continue; // @everyone
    if (configuredIds.has(role.id)) continue;
    unmanagedPositions.add(role.position);
  }

  const freeSlots: number[] = [];
  for (let position = 1; position <= maxBelow; position += 1) {
    if (!unmanagedPositions.has(position)) freeSlots.push(position);
  }

  const ordered = configuredRoles.slice().sort((a, b) => a.cfg.rank - b.cfg.rank);
  const total = ordered.length;
  if (freeSlots.length < total) {
    const message = `Only ${freeSlots.length} free role position(s) exist below the bot's highest role for ${total} configured roles. Unmanaged roles occupy other positions. Move the integration role above all roles or resolve the position collision in Discord, then run provisioning again.`;
    addIssue('hierarchy_required', 'position-collision', 'role hierarchy', message, message);
    return { state: 'hierarchy_required', issues, actions, desiredPositions: [], integrationRoleId: integrationRole.id, highestRoleId: highestRole.id, customBotRoleId: customBotRole.id };
  }

  const desiredPositions = ordered.map((entry, index) => ({
    name: entry.cfg.name,
    id: entry.current.id,
    position: freeSlots[total - 1 - index] as number,
  }));

  // Final safety checks before any API call.
  const usedTargets = new Set<number>();
  for (const target of desiredPositions) {
    const current = configuredRoles.find((entry) => entry.current.id === target.id)?.current;
    const collision =
      usedTargets.has(target.position) ||
      unmanagedPositions.has(target.position) ||
      target.position < 1 ||
      target.position >= highestRole.position ||
      target.position >= integrationRole.position ||
      target.id === highestRole.id ||
      target.id === integrationRole.id ||
      current?.managed === true;
    if (collision) {
      const message = `Role position plan for "${target.name}" collides with another role or is not below the bot's highest role. No position changes were applied. Review the role hierarchy in Discord, then run provisioning again.`;
      addIssue('hierarchy_required', 'position-collision', target.name, message, message);
      return { state: 'hierarchy_required', issues, actions, desiredPositions: [], integrationRoleId: integrationRole.id, highestRoleId: highestRole.id, customBotRoleId: customBotRole.id };
    }
    usedTargets.add(target.position);
  }

  return {
    state: 'ready',
    issues,
    actions,
    desiredPositions,
    integrationRoleId: integrationRole.id,
    highestRoleId: highestRole.id,
    customBotRoleId: customBotRole.id,
  };
}

const POSTING_TEXT = [
  'SendMessages',
  'SendMessagesInThreads',
  'EmbedLinks',
  'AttachFiles',
  'ReadMessageHistory',
  'AddReactions',
] as const;

const POSTING_FORUM = [...POSTING_TEXT, 'CreatePublicThreads'] as const;

function bits(names: readonly (keyof typeof PERMISSION_BITS)[]): bigint {
  let out = 0n;
  for (const name of names) out |= PERMISSION_BITS[name];
  return out;
}

function addAllow(map: Map<string, { allow: bigint; deny: bigint }>, target: string, names: readonly (keyof typeof PERMISSION_BITS)[]) {
  const entry = map.get(target) ?? { allow: 0n, deny: 0n };
  entry.allow |= bits(names);
  map.set(target, entry);
}

function addDeny(map: Map<string, { allow: bigint; deny: bigint }>, target: string, names: readonly (keyof typeof PERMISSION_BITS)[]) {
  const entry = map.get(target) ?? { allow: 0n, deny: 0n };
  entry.deny |= bits(names);
  map.set(target, entry);
}

/**
 * Desired permission overwrites for one channel, keyed by role name or "@everyone".
 * Pure and deterministic. The bot always gets ViewChannel so it can manage the
 * channel, but confidential channels deny it ReadMessageHistory and SendMessages.
 */
export function desiredOverwrites(config: DiscordConfig, channel: ChannelConfig): DesiredOverwrite[] {
  const p = config.permissions;
  const map = new Map<string, { allow: bigint; deny: bigint }>();
  const isCommunity = channel.category === p.communityCategory;
  const categoryRoles = new Set(p.categoryView[channel.category] ?? []);
  const channelOverride = channelViewRoles(p, channel.category, channel.name);
  const allowedRoles = new Set<string>(channelOverride ?? [...categoryRoles]);
  const bot = p.botRole;
  // The bot needs ViewChannel to manage channels and roles via channel overwrites.
  allowedRoles.add(bot);
  const isConfidential = p.confidentialChannels.includes(channel.name) || p.confidentialChannels.includes(`${channel.category}/${channel.name}`);
  const readOnlyList = p.readOnlyChannels[channel.name] ?? [];
  const isReadOnlyForEveryone = readOnlyList.includes('@everyone');
  const isReadOnly = Object.prototype.hasOwnProperty.call(p.readOnlyChannels, channel.name);
  const basePerms: readonly (keyof typeof PERMISSION_BITS)[] =
    channel.type === 'voice'
      ? ['Connect', 'Speak']
      : channel.type === 'forum'
        ? POSTING_FORUM
        : channel.type === 'announcement'
          ? ['EmbedLinks', 'AttachFiles', 'ReadMessageHistory', 'AddReactions']
          : POSTING_TEXT;

  if (isCommunity) {
    addAllow(map, '@everyone', ['ViewChannel', ...(isReadOnlyForEveryone ? [] : basePerms)]);
    if (isReadOnlyForEveryone) addDeny(map, '@everyone', [...POSTING_TEXT, 'CreatePublicThreads']);
  } else {
    addDeny(map, '@everyone', ['ViewChannel']);
    for (const role of allowedRoles) {
      if (role === '@everyone') continue;
      const readOnlyRole = isReadOnly && (isReadOnlyForEveryone || readOnlyList.includes(role));
      addAllow(map, role, ['ViewChannel', ...(readOnlyRole ? [] : basePerms)]);
    }
    // A channel override narrower than its category must explicitly deny the other roles.
    if (channelOverride) {
      for (const role of categoryRoles) {
        if (!allowedRoles.has(role)) addDeny(map, role, ['ViewChannel']);
      }
    }
  }

  // Announcement channels: only broadcasters can post; everyone else reads.
  if (channel.type === 'announcement') {
    addDeny(map, '@everyone', ['SendMessages', 'SendMessagesInThreads']);
    const broadcasters = new Set(p.announcementBroadcasters);
    const aff = p.announcementAffiliation[channel.category];
    if (Array.isArray(aff)) for (const r of aff) broadcasters.add(r);
    else if (aff) broadcasters.add(aff);
    for (const role of broadcasters) {
      if (!allowedRoles.has(role)) continue;
      addAllow(map, role, ['SendMessages']);
    }
  }

  // The bot can manage and see confidential channels, but must not read or post there.
  if (isConfidential && map.has(bot)) {
    addDeny(map, bot, ['ReadMessageHistory', 'SendMessages', 'SendMessagesInThreads', 'AddReactions', 'AttachFiles']);
  }

  const out: DesiredOverwrite[] = [];
  for (const [targetName, value] of map) {
    const allow = value.allow & ~value.deny;
    const deny = value.deny;
    if (allow === 0n && deny === 0n) continue;
    out.push({ targetName, allow: allow.toString(), deny: deny.toString() });
  }
  return out.sort((a, b) => a.targetName.localeCompare(b.targetName));
}

/** Build a full provisioning plan by comparing configuration with current guild state. */
export function buildPlan(config: DiscordConfig, snapshot: GuildSnapshot): ProvisionPlan {
  const plan: ProvisionPlan = {
    roleCreates: [],
    roleUpdates: [],
    rolePositions: [],
    categoryCreates: [],
    categoryUpdates: [],
    channelCreates: [],
    channelUpdates: [],
    overwriteUpdates: [],
    conflicts: [],
  };

  const roleByName = new Map<string, GuildRole[]>();
  for (const role of snapshot.roles) {
    const list = roleByName.get(role.name) ?? [];
    list.push(role);
    roleByName.set(role.name, list);
  }
  for (const role of config.roles) {
    const existing = roleByName.get(role.name) ?? [];
    if (existing.length > 1) {
      plan.conflicts.push({ kind: 'duplicate-role', resource: role.name, message: `Multiple roles named "${role.name}" exist. Resolve manually; the provisioner will not pick one.` });
      continue;
    }
    const current = existing[0];
    if (!current) {
      plan.roleCreates.push(role);
      continue;
    }
    const desiredPermissions = permissionsToBitfield(role.permissions).toString();
    const fields: RoleUpdate['fields'] = {};
    if (current.permissions !== desiredPermissions) fields.permissions = desiredPermissions;
    if (current.color !== role.color) fields.color = role.color;
    if (current.hoist !== role.hoist) fields.hoist = role.hoist;
    if (current.mentionable !== role.mentionable) fields.mentionable = role.mentionable;
    if (Object.keys(fields).length > 0) plan.roleUpdates.push({ role: current, config: role, fields });
  }

  // Desired role hierarchy among configured roles. Discord positions: higher number = higher role.
  // Positions are planned only when bot identity, permissions and hierarchy are fully ready.
  const hierarchy = evaluateRoleHierarchy(config, snapshot);
  if (hierarchy.state === 'ready') {
    for (const desired of hierarchy.desiredPositions) {
      const list = roleByName.get(desired.name) ?? [];
      if (list.length !== 1) continue;
      const current = list[0] as GuildRole;
      if (current.position !== desired.position) {
        plan.rolePositions.push({ name: desired.name, id: current.id, position: desired.position });
      }
    }
  }

  const categoryByName = new Map<string, GuildChannel[]>();
  for (const ch of snapshot.channels) {
    if (ch.type !== 4) continue;
    const list = categoryByName.get(ch.name) ?? [];
    list.push(ch);
    categoryByName.set(ch.name, list);
  }
  const channelsUnder = (categoryId: string | undefined, name: string): GuildChannel[] => {
    if (!categoryId) return [];
    return snapshot.channels.filter((ch) => ch.type !== 4 && ch.name === name && ch.parent_id === categoryId);
  };

  // Check community feature for announcement channels.
  const hasAnnouncement = config.channels.some((c) => c.type === 'announcement');
  const hasCommunity = snapshot.features.includes('COMMUNITY');
  if (hasAnnouncement && !hasCommunity) {
    plan.conflicts.push({
      kind: 'missing-community',
      resource: 'guild',
      message: 'This server does not have Community enabled. Announcement channels need it. Enable Community in Server Settings, then run again. No automatic fallback to text channels is applied.',
    });
  }

  const categoryIdsByName = new Map<string, string>();
  const categoryPositions = new Map<string, number>();
  config.categories.forEach((cat, index) => {
    const existing = categoryByName.get(cat.name) ?? [];
    if (existing.length > 1) {
      plan.conflicts.push({ kind: 'duplicate-channel', resource: cat.name, message: `Multiple categories named "${cat.name}" exist. Resolve manually.` });
      return;
    }
    const current = existing[0];
    if (!current) {
      plan.categoryCreates.push({ name: cat.name, description: cat.description, position: index });
      categoryPositions.set(cat.name, index);
      return;
    }
    categoryIdsByName.set(cat.name, current.id);
    categoryPositions.set(cat.name, current.position);
    const desiredTopic = `${cat.description} | Category owner: configured in discord/provisioner/config/permissions.json.`.slice(0, 1024);
    if ((current.topic ?? '') !== desiredTopic) {
      plan.categoryUpdates.push({ id: current.id, name: cat.name, topic: desiredTopic });
    }
  });

  for (const channel of config.channels) {
    const parentId = categoryIdsByName.get(channel.category);
    const existing = channelsUnder(parentId, channel.name);
    if (existing.length > 1) {
      plan.conflicts.push({ kind: 'duplicate-channel', resource: `${channel.category}/${channel.name}`, message: `Multiple channels named "${channel.name}" exist in category "${channel.category}". Resolve manually.` });
      continue;
    }
    const current = existing[0];
    const desired = desiredOverwrites(config, channel);
    if (!current) {
      plan.channelCreates.push({
        channel,
        parentName: channel.category,
        position: config.channels.filter((c) => c.category === channel.category).findIndex((c) => c.name === channel.name),
        overwrites: desired,
      });
      continue;
    }
    if (current.type !== channel.discordType) {
      plan.conflicts.push({
        kind: 'channel-type',
        resource: channel.name,
        message: `Existing channel "${channel.name}" has type ${current.type}, expected ${channel.discordType} (${channel.type}). Type is never changed automatically.`,
      });
      continue;
    }
    if (channel.type !== 'voice' && (current.topic ?? '') !== channel.topic) {
      plan.channelUpdates.push({ id: current.id, name: `${channel.category}/${channel.name}`, topic: channel.topic });
    }
    const currentOverwrites = new Map(current.permission_overwrites?.filter((o) => o.type === 0).map((o) => [o.id, o]) ?? []);
    const roleIdByName = new Map(snapshot.roles.map((r) => [r.name, r.id]));
    for (const ow of desired) {
      const targetId = ow.targetName === '@everyone' ? snapshot.guildId : roleIdByName.get(ow.targetName);
      if (!targetId) continue; // role will be created first; handled during apply
      const now = currentOverwrites.get(targetId);
      if (!now || now.allow !== ow.allow || now.deny !== ow.deny) {
        plan.overwriteUpdates.push({ channelId: current.id, channelName: `${channel.category}/${channel.name}`, targetName: ow.targetName, targetId, allow: ow.allow, deny: ow.deny });
      }
    }
  }

  return plan;
}

export function planSummary(plan: ProvisionPlan): Record<string, number> {
  return {
    rolesToCreate: plan.roleCreates.length,
    rolesToUpdate: plan.roleUpdates.length,
    rolePositionChanges: plan.rolePositions.length,
    categoriesToCreate: plan.categoryCreates.length,
    categoriesToUpdate: plan.categoryUpdates.length,
    channelsToCreate: plan.channelCreates.length,
    channelsToUpdate: plan.channelUpdates.length,
    overwritesToUpdate: plan.overwriteUpdates.length,
    conflicts: plan.conflicts.length,
  };
}
