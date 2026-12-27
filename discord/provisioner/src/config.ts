import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { CHANNEL_TYPES, isPermissionName } from '../../shared/contracts/permissions.ts';

/** Configuration-driven model for the KHAOS GROUP Discord server. */

const roleSchema = z.object({
  name: z.string().min(1).max(100),
  kind: z.enum(['authority', 'affiliation', 'bot']),
  rank: z.number().int().min(1),
  color: z.number().int().min(0).max(0xffffff),
  hoist: z.boolean(),
  mentionable: z.boolean(),
  permissions: z.array(z.string()).default([]),
});

const rolesFileSchema = z.object({
  version: z.literal(1),
  roles: z.array(roleSchema).min(1),
});

const categorySchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().min(1).max(1024),
  active: z.boolean().default(false),
});

const categoriesFileSchema = z.object({
  version: z.literal(1),
  categories: z.array(categorySchema).min(1),
});

const channelEntrySchema = z.object({
  name: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]{0,99}$/, 'Channel names must be lowercase letters, digits and dashes'),
  type: z.enum(['text', 'voice', 'announcement', 'forum']).default('text'),
  description: z.string().max(1024).optional(),
  instructions: z.string().max(1024).optional(),
});

const channelsFileSchema = z.object({
  version: z.literal(1),
  types: z.record(
    z.enum(['text', 'voice', 'announcement', 'forum']),
    z.object({ discordType: z.number().int(), instructions: z.string() }),
  ),
  channels: z.record(z.string(), z.array(channelEntrySchema)),
});

const permissionsFileSchema = z.object({
  version: z.literal(1),
  communityCategory: z.string().min(1),
  internalRoles: z.array(z.string()).min(1),
  communityRoles: z.array(z.string()).min(1),
  leadershipRoles: z.array(z.string()).min(1),
  announcementBroadcasters: z.array(z.string()).min(1),
  categoryView: z.record(z.string(), z.array(z.string())),
  channelView: z.record(z.string(), z.array(z.string())),
  confidentialChannels: z.array(z.string()),
  announcementAffiliation: z.record(z.string(), z.string()),
  readOnlyChannels: z.record(z.string(), z.array(z.string())),
  botRole: z.string().min(1),
  botRestrictedReadChannels: z.literal('confidential'),
});

export type RoleConfig = z.infer<typeof roleSchema>;
export type CategoryConfig = z.infer<typeof categorySchema>;
export type ChannelType = 'text' | 'voice' | 'announcement' | 'forum';

export interface ChannelConfig {
  name: string;
  category: string;
  type: ChannelType;
  discordType: number;
  description: string;
  instructions: string;
  topic: string;
}

export interface PermissionsConfig {
  version: 1;
  communityCategory: string;
  internalRoles: string[];
  communityRoles: string[];
  leadershipRoles: string[];
  announcementBroadcasters: string[];
  categoryView: Record<string, string[]>;
  channelView: Record<string, string[]>;
  confidentialChannels: string[];
  announcementAffiliation: Record<string, string[] | string>;
  readOnlyChannels: Record<string, string[]>;
  botRole: string;
  botRestrictedReadChannels: 'confidential';
}

export interface DiscordConfig {
  roles: RoleConfig[];
  /** Categories enabled for provisioning. */
  categories: CategoryConfig[];
  /** Channels in active categories. */
  channels: ChannelConfig[];
  /** Configured categories that are currently inactive and not provisioned or verified. */
  inactiveCategories: CategoryConfig[];
  /** Configured channels in inactive categories. */
  inactiveChannels: ChannelConfig[];
  /** All configured category names, including inactive ones. */
  allCategoryNames: Set<string>;
  /** All configured category/channel locations, including inactive ones. */
  allChannelLocations: Set<string>;
  categoryDescriptions: Map<string, string>;
  permissions: PermissionsConfig;
}

export function channelKey(category: string, name: string): string {
  return `${category}/${name}`;
}

/** Channel-specific permission view list; qualified keys take priority over bare names. */
export function channelViewRoles(permissions: PermissionsConfig, category: string, name: string): string[] | undefined {
  return permissions.channelView[channelKey(category, name)] ?? permissions.channelView[name];
}

function humanise(name: string): string {
  return name
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function configDir(): string {
  return join(dirname(fileURLToPath(import.meta.url)), '..', 'config');
}

/** Load and validate all provisioner configuration files. Throws on any error. */
export function loadConfig(dir = configDir()): DiscordConfig {
  const roles = rolesFileSchema.parse(readJson(join(dir, 'roles.json')));
  const categories = categoriesFileSchema.parse(readJson(join(dir, 'categories.json')));
  const channelsFile = channelsFileSchema.parse(readJson(join(dir, 'channels.json')));
  const permissions = permissionsFileSchema.parse(readJson(join(dir, 'permissions.json'))) as PermissionsConfig;

  const roleNames = new Set(roles.roles.map((r) => r.name));
  const categoryNames = new Set(categories.categories.map((c) => c.name));

  // Validate role data.
  if (roleNames.size !== roles.roles.length) throw new Error('Duplicate role names in roles.json');
  const ranks = new Set<number>();
  for (const role of roles.roles) {
    if (ranks.has(role.rank)) throw new Error(`Duplicate role rank ${role.rank}`);
    ranks.add(role.rank);
    for (const perm of role.permissions) {
      if (!isPermissionName(perm)) throw new Error(`Unknown permission "${perm}" on role "${role.name}"`);
    }
  }
  for (const role of roles.roles) {
    if (role.kind === 'bot' && role.permissions.includes('Administrator')) {
      throw new Error('The bot role must not have Administrator permission.');
    }
  }

  // Validate category data.
  if (categoryNames.size !== categories.categories.length) throw new Error('Duplicate category names in categories.json');

  // Validate channel data and topic rules. Names are unique per category
  // because Discord allows the same name in different categories.
  const channelKeys = new Set<string>();
  const channelNames = new Set<string>();
  const channels: ChannelConfig[] = [];
  for (const [categoryName, entries] of Object.entries(channelsFile.channels)) {
    if (!categoryNames.has(categoryName)) throw new Error(`channels.json references unknown category "${categoryName}"`);
    for (const entry of entries) {
      const key = channelKey(categoryName, entry.name);
      if (channelKeys.has(key)) throw new Error(`Duplicate channel name "${entry.name}" in category "${categoryName}"`);
      channelKeys.add(key);
      channelNames.add(entry.name);
      const typeMeta = channelsFile.types[entry.type];
      if (!typeMeta) throw new Error(`channels.json has no type definition for "${entry.type}"`);
      if (typeMeta.discordType !== CHANNEL_TYPES[entry.type]) {
        throw new Error(`Channel type mapping for "${entry.type}" does not match Discord type.`);
      }
      const description = entry.description ?? `${humanise(entry.name)} — ${categoryName}.`;
      const instructions = entry.instructions ?? typeMeta.instructions;
      if (entry.type === 'voice') {
        channels.push({ name: entry.name, category: categoryName, type: entry.type, discordType: typeMeta.discordType, description, instructions, topic: '' });
      } else {
        const topic = `${description} | ${instructions}`.slice(0, 1024);
        channels.push({ name: entry.name, category: categoryName, type: entry.type, discordType: typeMeta.discordType, description, instructions, topic });
      }
    }
  }
  for (const categoryName of categoryNames) {
    if (!channelsFile.channels[categoryName]?.length) throw new Error(`Category "${categoryName}" has no channels`);
  }
  for (const role of roles.roles) {
    if (role.kind === 'bot') channelNames.add(role.name);
  }

  // Validate permissions references.
  const checkRole = (role: string, where: string) => {
    if (role === '@everyone') return;
    if (!roleNames.has(role)) throw new Error(`permissions.json ${where} references unknown role "${role}"`);
  };
  if (!roleNames.has(permissions.botRole)) throw new Error('permissions.json botRole is not defined in roles.json');
  for (const list of [permissions.internalRoles, permissions.communityRoles, permissions.leadershipRoles, permissions.announcementBroadcasters]) {
    for (const role of list) checkRole(role, 'role list');
  }
  for (const [category, list] of Object.entries(permissions.categoryView)) {
    if (!categoryNames.has(category)) throw new Error(`categoryView references unknown category "${category}"`);
    for (const role of list) checkRole(role, `categoryView.${category}`);
  }
  for (const [channel, list] of Object.entries(permissions.channelView)) {
    if (channel.includes('/')) {
      const [category, name] = channel.split('/');
      if (!channelKeys.has(channelKey(category ?? '', name ?? ''))) throw new Error(`channelView references unknown channel "${channel}"`);
    } else if (!channelNames.has(channel)) {
      throw new Error(`channelView references unknown channel "${channel}"`);
    }
    for (const role of list) checkRole(role, `channelView.${channel}`);
  }
  for (const channel of permissions.confidentialChannels) {
    if (channel.includes('/')) {
      const [category, name] = channel.split('/');
      if (!channelKeys.has(channelKey(category ?? '', name ?? ''))) throw new Error(`confidentialChannels references unknown channel "${channel}"`);
    } else if (!channelNames.has(channel)) {
      throw new Error(`confidentialChannels references unknown channel "${channel}"`);
    }
  }
  for (const [channel, list] of Object.entries(permissions.readOnlyChannels)) {
    if (!channelNames.has(channel)) throw new Error(`readOnlyChannels references unknown channel "${channel}"`);
    for (const role of list) checkRole(role, `readOnlyChannels.${channel}`);
  }
  for (const [category, aff] of Object.entries(permissions.announcementAffiliation)) {
    if (!categoryNames.has(category)) throw new Error(`announcementAffiliation references unknown category "${category}"`);
    const list = Array.isArray(aff) ? aff : [aff];
    for (const role of list) checkRole(role, `announcementAffiliation.${category}`);
  }
  if (!permissions.communityCategory || !categoryNames.has(permissions.communityCategory)) {
    throw new Error('permissions.json communityCategory must be a configured category.');
  }
  for (const category of categoryNames) {
    if (!permissions.categoryView[category]) throw new Error(`permissions.json has no categoryView for "${category}"`);
  }

  const activeCategories = categories.categories.filter((c) => c.active);
  const inactiveCategories = categories.categories.filter((c) => !c.active);
  const activeCategoryNames = new Set(activeCategories.map((c) => c.name));
  if (activeCategories.length === 0) throw new Error('categories.json must have at least one active category');
  const activeChannels = channels.filter((c) => activeCategoryNames.has(c.category));
  const inactiveChannels = channels.filter((c) => !activeCategoryNames.has(c.category));
  const categoryDescriptions = new Map(categories.categories.map((c) => [c.name, c.description]));
  return {
    roles: [...roles.roles].sort((a, b) => a.rank - b.rank),
    categories: activeCategories,
    channels: activeChannels,
    inactiveCategories,
    inactiveChannels,
    allCategoryNames: categoryNames,
    allChannelLocations: new Set(channels.map((c) => `${c.category}|${c.name}`)),
    categoryDescriptions,
    permissions,
  };
}
