import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig, configDir } from '../provisioner/src/config.ts';
import { buildPlan, desiredOverwrites, evaluateRoleHierarchy, planSummary } from '../provisioner/src/plan.ts';
import { runProvisioning } from '../provisioner/src/provisioner.ts';
import { verifyGuild } from '../provisioner/src/verify.ts';
import { HttpTransport, DiscordApiError } from '../provisioner/src/transport.ts';
import { silentLogger } from '../provisioner/src/logger.ts';
import { PERMISSION_BITS, permissionsToBitfield } from '../shared/contracts/permissions.ts';
import { formatReportMarkdown } from '../provisioner/src/report.ts';

const GUILD_ID = '111111111111111111';
const BOT_USER_ID = '222222222222222222';
const BOT_INTEGRATION_ROLE_ID = '900000000000000001';
const EXISTING_ADMIN_ROLE_ID = '999999999999999999';
function loadAllActiveConfig() {
  const dir = mkdtempSync(join(tmpdir(), 'khaos-all-active-'));
  try {
    cpSync(configDir(), dir, { recursive: true });
    const path = join(dir, 'categories.json');
    const data = JSON.parse(readFileSync(path, 'utf8'));
    for (const cat of data.categories) cat.active = true;
    writeFileSync(path, JSON.stringify(data));
    return loadConfig(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const config = loadConfig();
const allConfig = loadAllActiveConfig();
const logger = silentLogger();
const CONFIGURED_ROLE_NAMES = new Set(config.roles.map((role) => role.name));
const BOT_CONFIGURED_PERMISSIONS = permissionsToBitfield(config.roles.find((role) => role.kind === 'bot').permissions).toString();

class InMemoryTransport {
  constructor({ features = ['COMMUNITY'], failCreateChannel = null, failRolePositions = false, memberMissing = false } = {}) {
    this.guild = { id: GUILD_ID, name: 'KHAOS GROUP', features };
    this.botUserId = BOT_USER_ID;
    this.botRoleIds = [BOT_INTEGRATION_ROLE_ID];
    this.roles = [
      { id: GUILD_ID, name: '@everyone', permissions: '0', color: 0, hoist: false, mentionable: false, position: 0 },
      {
        id: BOT_INTEGRATION_ROLE_ID,
        name: 'Khaos Group Operations',
        permissions: BOT_CONFIGURED_PERMISSIONS,
        color: 0,
        hoist: false,
        mentionable: false,
        position: 1,
        managed: true,
        tags: { bot_id: BOT_USER_ID, integration_id: '333333333333333333' },
      },
      { id: EXISTING_ADMIN_ROLE_ID, name: 'Existing Admin', permissions: PERMISSION_BITS.Administrator.toString(), color: 0, hoist: false, mentionable: false, position: 2 },
    ];
    this.channels = [{ id: '888888888888888888', type: 0, name: 'existing-general', parent_id: null, topic: '', position: 0, permission_overwrites: [] }];
    this.nextId = 500000000000000000n;
    this.calls = [];
    this.failCreateChannel = failCreateChannel;
    this.failRolePositions = failRolePositions;
    this.memberMissing = memberMissing;
  }
  id() {
    this.nextId += 1n;
    return this.nextId.toString();
  }
  highestBotRole() {
    const botRoles = this.roles.filter((role) => this.botRoleIds.includes(role.id));
    if (botRoles.length === 0) return undefined;
    return botRoles
      .slice()
      .sort((a, b) => {
        if (a.position !== b.position) return a.position - b.position;
        const aId = BigInt(a.id);
        const bId = BigInt(b.id);
        if (aId === bId) return 0;
        return aId < bId ? 1 : -1;
      })
      .at(-1);
  }
  assignCustomBotRole() {
    const role = this.roles.find((entry) => entry.name === 'Khaos Operations Bot');
    if (!role) throw new Error('Custom bot role has not been created yet.');
    if (!this.botRoleIds.includes(role.id)) this.botRoleIds.push(role.id);
  }
  moveIntegrationRoleToTop() {
    const integration = this.roles.find((role) => role.id === BOT_INTEGRATION_ROLE_ID);
    if (!integration) throw new Error('Integration role is missing.');
    const highestOther = Math.max(0, ...this.roles.filter((role) => role.id !== integration.id && role.id !== GUILD_ID).map((role) => role.position));
    integration.position = highestOther + 1;
  }
  async getGuild() { return { ...this.guild }; }
  async getCurrentUser() { return { id: this.botUserId }; }
  async getGuildMember() {
    if (this.memberMissing) throw new DiscordApiError('Unknown Member', 404, 10007);
    return { roles: [...this.botRoleIds] };
  }
  async listRoles() { return this.roles.map((role) => ({ ...role, tags: role.tags ? { ...role.tags } : undefined })); }
  async listChannels() { return this.channels.map((c) => ({ ...c, permission_overwrites: (c.permission_overwrites ?? []).map((o) => ({ ...o })) })); }
  async createRole(_guildId, body) {
    this.calls.push({ op: 'createRole', name: body.name });
    // Discord places new roles at the bottom of the hierarchy and shifts existing roles up.
    for (const existing of this.roles) {
      if (existing.id !== GUILD_ID) existing.position += 1;
    }
    const role = { id: this.id(), name: body.name, permissions: body.permissions ?? '0', color: body.color ?? 0, hoist: Boolean(body.hoist), mentionable: Boolean(body.mentionable), position: 1, managed: false };
    this.roles.push(role);
    return { ...role };
  }
  async editRole(_guildId, roleId, body) {
    this.calls.push({ op: 'editRole', roleId });
    const role = this.roles.find((r) => r.id === roleId);
    Object.assign(role, body);
    return { ...role };
  }
  async editRolePositions(_guildId, positions) {
    this.calls.push({ op: 'editRolePositions', count: positions.length, positions: positions.map((p) => ({ ...p })) });
    if (this.failRolePositions) throw new DiscordApiError('Missing Permissions', 403, 50013);
    const highest = this.highestBotRole();
    for (const p of positions) {
      const role = this.roles.find((r) => r.id === p.id);
      if (!role) throw new DiscordApiError('Unknown Role', 404, 10011);
      if (role.managed) throw new DiscordApiError('Missing Permissions', 403, 50013);
      if (highest && (role.id === highest.id || p.position >= highest.position)) throw new DiscordApiError('Missing Permissions', 403, 50013);
      const collision = this.roles.find(
        (other) => other.id !== GUILD_ID && other.id !== role.id && other.position === p.position && !CONFIGURED_ROLE_NAMES.has(other.name),
      );
      if (collision) throw new DiscordApiError('Missing Permissions', 403, 50013);
    }
    for (const p of positions) {
      const role = this.roles.find((r) => r.id === p.id);
      if (role) role.position = p.position;
    }
    return this.listRoles();
  }
  async createChannel(_guildId, body) {
    this.calls.push({ op: 'createChannel', name: body.name, type: body.type });
    if (this.failCreateChannel && body.name === this.failCreateChannel) {
      this.failCreateChannel = null;
      throw new DiscordApiError('Simulated channel create failure', 500);
    }
    const ch = {
      id: this.id(),
      type: body.type,
      name: body.name,
      parent_id: body.parent_id ?? null,
      topic: body.topic ?? '',
      position: body.position ?? 0,
      permission_overwrites: (body.permission_overwrites ?? []).map((o) => ({ ...o })),
    };
    this.channels.push(ch);
    return { ...ch };
  }
  async editChannel(channelId, body) {
    this.calls.push({ op: 'editChannel', channelId });
    const ch = this.channels.find((c) => c.id === channelId);
    Object.assign(ch, body);
    return { ...ch };
  }
  async editChannelOverwrite(channelId, targetId, body) {
    this.calls.push({ op: 'editChannelOverwrite', channelId, targetId });
    const ch = this.channels.find((c) => c.id === channelId);
    const existing = ch.permission_overwrites.find((o) => o.id === targetId && o.type === 0);
    if (existing) Object.assign(existing, body);
    else ch.permission_overwrites.push({ id: targetId, type: 0, ...body });
  }
}

const counts = () => {
  const byCat = {};
  for (const [cat, list] of Object.entries(JSON.parse(readFileSync(join(configDir(), 'channels.json'), 'utf8')).channels)) byCat[cat] = list.length;
  return byCat;
};


const snapshotOf = (transport) => ({
  guildId: GUILD_ID,
  features: transport.guild.features,
  roles: transport.roles.map((role) => ({ ...role, tags: role.tags ? { ...role.tags } : undefined })),
  channels: transport.channels.map((c) => ({ ...c, permission_overwrites: (c.permission_overwrites ?? []).map((o) => ({ ...o })) })),
  botUserId: transport.botUserId,
  botRoleIds: [...transport.botRoleIds],
});

async function runSetup(transport, options = {}, cfg = config) {
  return runProvisioning({ transport, config: cfg, guildId: GUILD_ID, mode: 'setup', logger, ...options });
}

async function bootstrapTransport(options = {}, cfg = config) {
  const transport = new InMemoryTransport(options);
  const first = await runSetup(transport, {}, cfg);
  return { transport, first };
}

async function readyForFull(options = {}, cfg = config) {
  const { transport, first } = await bootstrapTransport(options, cfg);
  assert.equal(first.stage, 'bootstrap_required', JSON.stringify(first.errors));
  assert.equal(first.applied.categoriesCreated, 0);
  assert.equal(first.applied.channelsCreated, 0);
  transport.assignCustomBotRole();
  transport.moveIntegrationRoleToTop();
  return transport;
}

async function fullyProvisioned(options = {}, cfg = config) {
  const transport = await readyForFull(options, cfg);
  const result = await runSetup(transport, {}, cfg);
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.equal(result.stage, 'ready');
  return transport;
}

test('config keeps full infrastructure and activates only five categories', () => {
  assert.equal(allConfig.categories.length, 22);
  assert.equal(allConfig.channels.length, 176);
  assert.equal(config.categories.length, 5);
  assert.deepEqual(config.categories.map((c) => c.name), ['Engineering', 'Quantitative Research', 'Security Research', 'Research Library', 'Project Management']);
  assert.equal(config.channels.length, 15);
  assert.equal(config.inactiveCategories.length, 17);
  assert.equal(config.inactiveChannels.length, 161);
  const expectedCounts = counts();
  for (const cat of allConfig.categories) {
    const list = allConfig.channels.filter((c) => c.category === cat.name);
    assert.equal(list.length, expectedCounts[cat.name], `channel count for ${cat.name}`);
  }
  const byName = Object.fromEntries(allConfig.channels.map((c) => [c.name, c]));
  assert.equal(byName['research-proposals'].type, 'forum');
  assert.equal(byName['research-papers'].type, 'forum');
  assert.equal(byName['active-projects'].type, 'text');
  assert.equal(byName['company-announcements'].type, 'announcement');
  assert.equal(byName['confidential-executive'].type, 'text');
  assert.equal(byName['group-meeting-room'].type, 'voice');
  assert.ok(byName['confidential-executive'].topic.includes('Never forward'));
  assert.ok(config.channels.some((c) => c.name === 'mit-eecs'));
  assert.ok(config.channels.some((c) => c.name === 'hardware-security'));
  const roleNames = new Set(config.roles.map((r) => r.name));
  for (const required of ['Founder / CEO', 'Executive Leadership', 'Business Director', 'Department Manager', 'Project Manager', 'Senior Researcher', 'Research Associate', 'Engineer', 'Intern', 'External Collaborator', 'Community Member', 'Khaos Operations Bot', 'KR', 'KT', 'KS', 'KM', 'KC', 'KAM', 'KPE', 'KV']) {
    assert.ok(roleNames.has(required), `missing role ${required}`);
  }
  const bot = config.roles.find((r) => r.kind === 'bot');
  assert.ok(!bot.permissions.includes('Administrator'));
  assert.ok(bot.permissions.includes('ManageChannels'));
  assert.equal(config.roles.filter((r) => r.kind === 'affiliation').length, 8);
});

test('config validation rejects Administrator on the bot and unknown references', () => {
  const dir = mkdtempSync(join(tmpdir(), 'khaos-config-'));
  try {
    cpSync(configDir(), dir, { recursive: true });
    const rolesPath = join(dir, 'roles.json');
    const roles = JSON.parse(readFileSync(rolesPath, 'utf8'));
    roles.roles.find((r) => r.kind === 'bot').permissions.push('Administrator');
    writeFileSync(rolesPath, JSON.stringify(roles));
    assert.throws(() => loadConfig(dir), /must not have Administrator/);
    cpSync(configDir(), dir, { recursive: true });
    const permsPath = join(dir, 'permissions.json');
    const perms = JSON.parse(readFileSync(permsPath, 'utf8'));
    perms.channelView['not-a-channel'] = ['Founder / CEO'];
    writeFileSync(permsPath, JSON.stringify(perms));
    assert.throws(() => loadConfig(dir), /unknown channel/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('overwrites: community is open only to community category; confidential and executive channels are restricted', () => {
  const ow = (channelName) => Object.fromEntries(desiredOverwrites(allConfig, allConfig.channels.find((c) => c.name === channelName)).map((o) => [o.targetName, o]));
  const general = ow('general');
  assert.ok((BigInt(general['@everyone'].deny) & PERMISSION_BITS.ViewChannel) !== 0n, '@everyone denied on internal channel');
  assert.equal(general['Community Member'], undefined);
  assert.equal(general['External Collaborator'], undefined);
  assert.ok((BigInt(general['Engineer'].allow) & PERMISSION_BITS.ViewChannel) !== 0n);

  const community = ow('community-general');
  assert.ok((BigInt(community['@everyone'].allow) & PERMISSION_BITS.ViewChannel) !== 0n);
  assert.equal(community['Community Member'], undefined);

  const exec = ow('confidential-executive');
  assert.ok((BigInt(exec['@everyone'].deny) & PERMISSION_BITS.ViewChannel) !== 0n);
  assert.ok((BigInt(exec['Founder / CEO'].allow) & PERMISSION_BITS.ViewChannel) !== 0n);
  assert.ok((BigInt(exec['Executive Leadership'].allow) & PERMISSION_BITS.ViewChannel) !== 0n);
  for (const forbidden of ['Community Member', 'External Collaborator', 'Intern', 'Engineer', 'Business Director', 'KR']) {
    const entry = exec[forbidden];
    assert.ok(!entry || (BigInt(entry.allow) & PERMISSION_BITS.ViewChannel) === 0n, `${forbidden} must not access confidential-executive`);
  }
  const bot = exec['Khaos Operations Bot'];
  assert.ok(bot, 'bot can manage confidential channels');
  assert.ok((BigInt(bot.deny) & PERMISSION_BITS.ReadMessageHistory) !== 0n, 'bot cannot read confidential history');
  assert.ok((BigInt(bot.deny) & PERMISSION_BITS.SendMessages) !== 0n, 'bot cannot post in confidential channels');

  const ds = ow('deal-sourcing');
  assert.equal(ds['Community Member'], undefined);
  assert.ok(!ds['Engineer'] || (BigInt(ds['Engineer'].allow) & PERMISSION_BITS.ViewChannel) === 0n);
  assert.ok((BigInt(ds['KPE'].allow) & PERMISSION_BITS.ViewChannel) !== 0n);

  const ksOnly = ow('vulnerability-research');
  assert.ok(!ksOnly['Intern'] || (BigInt(ksOnly['Intern'].allow) & PERMISSION_BITS.ViewChannel) === 0n);
  assert.ok((BigInt(ksOnly['KS'].allow) & PERMISSION_BITS.ViewChannel) !== 0n);
  assert.ok(!ksOnly['Engineer'] || (BigInt(ksOnly['Engineer'].allow) & PERMISSION_BITS.ViewChannel) === 0n);

  const announcement = ow('company-announcements');
  assert.ok((BigInt(announcement['Founder / CEO'].allow) & PERMISSION_BITS.SendMessages) !== 0n);
  assert.ok((BigInt(announcement['Engineer'].allow) & PERMISSION_BITS.SendMessages) === 0n);
  assert.ok((BigInt(announcement['@everyone'].deny) & PERMISSION_BITS.SendMessages) !== 0n);
  const krAnn = ow('kr-announcements');
  assert.ok((BigInt(krAnn['KR'].allow) & PERMISSION_BITS.SendMessages) !== 0n);

  const welcome = ow('welcome');
  for (const [target, value] of Object.entries(welcome)) {
    if (target === 'Khaos Operations Bot') continue; // bot may post welcome messages
    assert.ok((BigInt(value.allow) & PERMISSION_BITS.SendMessages) === 0n, 'welcome is read only');
  }
  const forum = ow('research-proposals');
  assert.ok((BigInt(forum['Senior Researcher'].allow) & PERMISSION_BITS.CreatePublicThreads) !== 0n);
  assert.equal(forum['Community Member'], undefined);
});

test('dry-run plan on a fresh server reports bootstrap stage without writing and conflicts block missing Community', async () => {
  const fresh = new InMemoryTransport();
  fresh.channels = [];
  const result = await runSetup(fresh, { dryRun: true });
  assert.equal(result.stage, 'bootstrap_required');
  assert.equal(result.ok, false);
  assert.equal(result.applied.rolesCreated, 0);
  assert.equal(result.summary.rolesToCreate, 20);
  assert.equal(result.summary.categoriesToCreate, 5);
  assert.equal(result.summary.channelsToCreate, config.channels.length);
  assert.equal(result.summary.rolePositionChanges, 0);
  assert.ok(result.actionsRequired.some((action) => action.includes('Khaos Operations Bot')));
  assert.ok(result.actionsRequired.some((action) => /Khaos Group Operations/.test(action) && /above/i.test(action)));
  assert.equal(fresh.calls.length, 0, 'dry run must not call write operations');
  const noCommunity = new InMemoryTransport({ features: [] });
  const blocked = await runSetup(noCommunity, { dryRun: true }, allConfig);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.stage, 'blocked');
  assert.ok(blocked.plan.conflicts.some((c) => c.kind === 'missing-community'));
});

test('two-stage setup bootstraps roles, stops before channels, then completes after administrator action', async () => {
  const transport = new InMemoryTransport();
  const first = await runSetup(transport);
  assert.equal(first.ok, false);
  assert.equal(first.stage, 'bootstrap_required');
  assert.equal(first.errors.length, 0);
  assert.equal(first.applied.rolesCreated, 20);
  assert.equal(first.applied.categoriesCreated, 0);
  assert.equal(first.applied.channelsCreated, 0);
  assert.equal(first.applied.rolePositionsSet, 0);
  assert.ok(first.actionsRequired.some((action) => action.includes('Khaos Operations Bot')));
  assert.ok(!transport.calls.some((call) => call.op === 'createChannel'), 'stage 1 must not create channels');
  assert.equal(transport.channels.length, 1, 'only the existing unmanaged channel remains');
  assert.ok(transport.roles.some((r) => r.name === 'Existing Admin'));

  // Roles exist but the custom bot role is not assigned yet. Setup must stop again.
  const second = await runSetup(transport);
  assert.equal(second.ok, false);
  assert.equal(second.stage, 'hierarchy_required');
  assert.equal(second.applied.rolesCreated, 0);
  assert.equal(second.applied.categoriesCreated, 0);
  assert.equal(second.applied.channelsCreated, 0);
  assert.ok(second.actionsRequired.some((action) => action.includes('Khaos Operations Bot')));
  assert.ok(!transport.calls.some((call) => call.op === 'createChannel'));

  // Administrator assigns the custom bot role and moves the integration role above all configured roles.
  transport.assignCustomBotRole();
  transport.moveIntegrationRoleToTop();
  const callsBefore = transport.calls.length;
  const third = await runSetup(transport);
  assert.equal(third.ok, true, JSON.stringify(third.errors));
  assert.equal(third.stage, 'ready');
  assert.equal(third.applied.rolesCreated, 0);
  assert.equal(third.applied.categoriesCreated, 5);
  assert.equal(third.applied.channelsCreated, config.channels.length);
  assert.equal(third.errors.length, 0);
  assert.ok(third.plan.rolePositions.every((position) => position.id !== BOT_INTEGRATION_ROLE_ID), 'integration role must never be moved');
  assert.ok(transport.calls.slice(callsBefore).some((call) => call.op === 'createChannel'));

  const report = verifyGuild(config, snapshotOf(transport), 'KHAOS GROUP');
  assert.equal(report.ok, true, JSON.stringify(report.checks.filter((c) => c.status === 'fail'), null, 2));
  assert.equal(report.inventory.foundCategories, 5);
  assert.equal(report.inventory.foundChannels, config.channels.length);
  assert.equal(report.inventory.foundRoles, 20);
  assert.equal(report.inventory.channelTypes.forum.expected, 0);
  assert.equal(report.inventory.channelTypes.voice.expected, 0);
  assert.ok(report.checks.some((c) => c.id === 'role.bot.integration' && c.status === 'pass'));
  assert.ok(report.checks.some((c) => c.id === 'role.bot.custom-role' && c.status === 'pass'));
  assert.ok(report.checks.some((c) => c.id === 'role.bot.actual.no-admin' && c.status === 'pass'));
  assert.ok(report.checks.some((c) => c.id === 'role.bot.no-admin' && c.status === 'pass'));
  assert.ok(report.checks.some((c) => c.id === 'roles.hierarchy' && c.status === 'pass'));
  assert.ok(report.checks.some((c) => c.id === 'isolation.community' && c.status === 'pass'));
      const allReport = verifyGuild(allConfig, snapshotOf(await fullyProvisioned({}, allConfig)), 'KHAOS GROUP');
    assert.equal(allReport.ok, true, JSON.stringify(allReport.checks.filter((c) => c.status === 'fail')));
    for (const confidential of allConfig.permissions.confidentialChannels) {
      assert.ok(allReport.checks.some((c) => c.id === `confidential.${confidential}` && c.status === 'pass'), `confidential check ${confidential}`);
    }

  // Existing unmanaged resources are untouched.
  assert.ok(transport.roles.some((r) => r.name === 'Existing Admin'));
  assert.ok(transport.channels.some((c) => c.name === 'existing-general'));

  // Re-running setup creates no duplicates and performs no writes.
  const callsBeforeRepeat = transport.calls.length;
  const fourth = await runSetup(transport);
  assert.equal(fourth.ok, true);
  assert.equal(fourth.stage, 'ready');
  assert.equal(fourth.applied.rolesCreated, 0);
  assert.equal(fourth.applied.categoriesCreated, 0);
  assert.equal(fourth.applied.channelsCreated, 0);
  assert.equal(transport.calls.length, callsBeforeRepeat, 'repeat setup must not write anything');
  assert.equal(transport.channels.filter((c) => c.name === 'mit-eecs').length, 1);
  assert.equal(transport.roles.filter((r) => r.name === 'Founder / CEO').length, 1);
  const secondReport = verifyGuild(config, snapshotOf(transport), 'KHAOS GROUP');
  assert.equal(secondReport.ok, true);
  const md = formatReportMarkdown(secondReport);
  assert.match(md, /KHAOS GROUP Discord verification report/);
  assert.match(md, /Result: \*\*PASS\*\*/);
});

test('bot identity failures block safely and never guess the integration role', async () => {
  const noIntegrationMetadata = new InMemoryTransport();
  const integration = noIntegrationMetadata.roles.find((role) => role.id === BOT_INTEGRATION_ROLE_ID);
  delete integration.tags;
  const blocked = await runSetup(noIntegrationMetadata);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.stage, 'blocked');
  assert.ok(blocked.errors.some((error) => /integration-managed role could not be identified/i.test(error)));
  assert.equal(noIntegrationMetadata.calls.length, 0, 'no writes when bot role cannot be identified');

  const missingMember = new InMemoryTransport({ memberMissing: true });
  await assert.rejects(() => runSetup(missingMember), /Could not retrieve the bot guild member record/);
  assert.equal(missingMember.calls.length, 0);
});

test('hierarchy unmet blocks setup before categories, channels or position writes', async () => {
  const { transport } = await bootstrapTransport();
  transport.assignCustomBotRole();
  const integration = transport.roles.find((role) => role.id === BOT_INTEGRATION_ROLE_ID);
  const founder = transport.roles.find((role) => role.name === 'Founder / CEO');
  integration.position = 1;
  founder.position = 2;
  const callsBefore = transport.calls.length;
  const result = await runSetup(transport);
  assert.equal(result.ok, false);
  assert.equal(result.stage, 'hierarchy_required');
  assert.equal(result.applied.rolePositionsSet, 0);
  assert.equal(result.applied.categoriesCreated, 0);
  assert.equal(result.applied.channelsCreated, 0);
  assert.ok(result.actionsRequired.some((action) => /Khaos Group Operations/.test(action)));
  const newCalls = transport.calls.slice(callsBefore);
  assert.ok(!newCalls.some((call) => call.op === 'editRolePositions'), 'no partial position update');
  assert.ok(!newCalls.some((call) => call.op === 'createChannel'), 'no channels when hierarchy is unmet');
});

test('Discord rejecting role-position changes stops before categories and channels', async () => {
  const transport = await readyForFull();
  const founder = transport.roles.find((role) => role.name === 'Founder / CEO');
  const kv = transport.roles.find((role) => role.name === 'KV');
  const founderPosition = founder.position;
  founder.position = kv.position;
  kv.position = founderPosition;
  transport.failRolePositions = true;
  const result = await runSetup(transport);
  assert.equal(result.ok, false);
  assert.equal(result.stage, 'blocked');
  assert.equal(result.applied.rolePositionsSet, 0);
  assert.equal(result.applied.categoriesCreated, 0);
  assert.equal(result.applied.channelsCreated, 0);
  assert.ok(result.errors.some((error) => /Role positions could not be applied/.test(error)));
  assert.ok(transport.calls.some((call) => call.op === 'editRolePositions'));
  assert.ok(!transport.calls.some((call) => call.op === 'createChannel'), 'no channels after position failure');
});

test('verification detects missing resources, type drift, permission drift and community leaks', async () => {
  const transport = await fullyProvisioned({}, allConfig);
  const snapshot = snapshotOf(transport);
  assert.equal(verifyGuild(allConfig, snapshot).ok, true);

  // Missing channel.
  const missing = structuredClone(snapshot);
  missing.channels = missing.channels.filter((c) => c.name !== 'research-papers');
  let r = verifyGuild(allConfig, missing);
  assert.equal(r.ok, false);
  assert.ok(r.checks.some((c) => c.id === 'channel.exists.research-papers' && c.status === 'fail'));

  // Wrong channel type: never auto changed, reported as conflict.
  const wrongType = { ...missing, channels: snapshot.channels.map((c) => (c.name === 'research-papers' ? { ...c, type: 0 } : { ...c })) };
  const plan = buildPlan(allConfig, wrongType);
  assert.ok(plan.conflicts.some((c) => c.kind === 'channel-type' && c.resource === 'research-papers'));

  // Join community role to confidential channel (leak).
  const leak = structuredClone(snapshot);
  const community = leak.roles.find((x) => x.name === 'Community Member');
  const exec = leak.channels.find((c) => c.name === 'confidential-executive');
  exec.permission_overwrites.push({ id: community.id, type: 0, allow: PERMISSION_BITS.ViewChannel.toString(), deny: '0' });
  r = verifyGuild(allConfig, leak);
  assert.equal(r.ok, false);
  assert.ok(r.checks.some((c) => c.id === 'confidential.confidential-executive' && c.status === 'fail'));
  assert.ok(r.checks.some((c) => c.id === 'isolation.Community Member.confidential-executive' && c.status === 'fail'));

  // Community role gets ViewChannel on an internal channel (isolation break).
  const leak2 = structuredClone(snapshot);
  const community2 = leak2.roles.find((x) => x.name === 'Community Member');
  const general = leak2.channels.find((c) => c.name === 'general');
  general.permission_overwrites.push({ id: community2.id, type: 0, allow: PERMISSION_BITS.ViewChannel.toString(), deny: '0' });
  r = verifyGuild(allConfig, leak2);
  assert.equal(r.ok, false);
  assert.ok(r.checks.some((c) => c.id === 'isolation.community' && c.status === 'fail'));
});

test('verification checks the real bot integration role, permissions, assignment and hierarchy', async () => {
  const transport = await fullyProvisioned();
  const snapshot = snapshotOf(transport);

  // Real integration role has Administrator.
  const adminSnapshot = structuredClone(snapshot);
  const integration = adminSnapshot.roles.find((role) => role.id === BOT_INTEGRATION_ROLE_ID);
  integration.permissions = (BigInt(integration.permissions) | PERMISSION_BITS.Administrator).toString();
  let report = verifyGuild(config, adminSnapshot);
  assert.equal(report.ok, false);
  assert.ok(report.checks.some((c) => c.id === 'role.bot.actual.no-admin' && c.status === 'fail'));
  assert.ok(report.checks.some((c) => c.id === 'roles.hierarchy' && c.status === 'fail'));

  // Missing bot permission and missing custom role assignment.
  const permissionSnapshot = structuredClone(snapshot);
  const integration2 = permissionSnapshot.roles.find((role) => role.id === BOT_INTEGRATION_ROLE_ID);
  integration2.permissions = (BigInt(integration2.permissions) & ~PERMISSION_BITS.ManageRoles).toString();
  permissionSnapshot.botRoleIds = [BOT_INTEGRATION_ROLE_ID];
  report = verifyGuild(config, permissionSnapshot);
  assert.equal(report.ok, false);
  assert.ok(report.checks.some((c) => c.id === 'role.bot.custom-role' && c.status === 'fail'));
  assert.ok(report.checks.some((c) => c.id === 'roles.hierarchy.readiness' && c.status === 'fail'));
  assert.ok(report.checks.some((c) => c.id === 'roles.hierarchy' && c.status === 'fail' && /ManageRoles/.test(c.detail)));

  // Bot integration role below a configured role.
  const lowSnapshot = structuredClone(snapshot);
  lowSnapshot.roles.find((role) => role.id === BOT_INTEGRATION_ROLE_ID).position = 1;
  lowSnapshot.roles.find((role) => role.name === 'Founder / CEO').position = 2;
  report = verifyGuild(config, lowSnapshot);
  assert.equal(report.ok, false);
  assert.ok(report.checks.some((c) => c.id === 'roles.hierarchy.readiness' && c.status === 'fail'));

  // Integration role metadata missing.
  const noMetadata = structuredClone(snapshot);
  delete noMetadata.roles.find((role) => role.id === BOT_INTEGRATION_ROLE_ID).tags;
  report = verifyGuild(config, noMetadata);
  assert.equal(report.ok, false);
  assert.ok(report.checks.some((c) => c.id === 'role.bot.integration' && c.status === 'fail'));
});

test('update applies safe drift only and never deletes or changes types', async () => {
  const transport = await fullyProvisioned({}, allConfig);
  const general = transport.channels.find((c) => c.name === 'general');
  const oldTopic = general.topic;
  general.topic = 'stale topic';
  const welcome = transport.channels.find((c) => c.name === 'welcome');
  const engineer = transport.roles.find((r) => r.name === 'Engineer');
  const overwrite = welcome.permission_overwrites.find((o) => o.id === engineer.id);
  overwrite.allow = '0';
  const beforeCount = transport.channels.length;
  const dry = await runProvisioning({ transport, config: allConfig, guildId: GUILD_ID, mode: 'update', dryRun: true, logger });
  assert.equal(dry.stage, 'ready');
  assert.equal(dry.ok, true);
  assert.equal(dry.summary.channelsToUpdate, 1);
  assert.ok(dry.summary.overwritesToUpdate >= 1);
  const applied = await runProvisioning({ transport, config: allConfig, guildId: GUILD_ID, mode: 'update', logger });
  assert.equal(applied.ok, true);
  assert.equal(applied.stage, 'ready');
  assert.equal(general.topic, oldTopic);
  assert.equal(transport.channels.length, beforeCount, 'no channels deleted or created');
  const report = verifyGuild(allConfig, snapshotOf(transport));
  assert.equal(report.ok, true, JSON.stringify(report.checks.filter((c) => c.status === 'fail')));
});

test('update mode with hierarchy drift stops before any role, topic or overwrite write', async () => {
  const transport = await fullyProvisioned({}, allConfig);
  const general = transport.channels.find((c) => c.name === 'general');
  general.topic = 'stale topic';
  const welcome = transport.channels.find((c) => c.name === 'welcome');
  const engineer = transport.roles.find((r) => r.name === 'Engineer');
  const overwrite = welcome.permission_overwrites.find((o) => o.id === engineer.id);
  overwrite.allow = '0';

  const integration = transport.roles.find((role) => role.id === BOT_INTEGRATION_ROLE_ID);
  const founder = transport.roles.find((role) => role.name === 'Founder / CEO');
  integration.position = 1;
  founder.position = 20;

  const callsBefore = transport.calls.length;
  const blocked = await runProvisioning({ transport, config: allConfig, guildId: GUILD_ID, mode: 'update', logger });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.stage, 'hierarchy_required');
  assert.equal(blocked.applied.rolesUpdated, 0);
  assert.equal(blocked.applied.rolePositionsSet, 0);
  assert.equal(blocked.applied.channelsUpdated, 0);
  assert.equal(blocked.applied.overwritesUpdated, 0);
  assert.equal(transport.calls.length, callsBefore, 'no writes when update hierarchy is unmet');

  // Restore the hierarchy. Update then applies the safe drift.
  transport.moveIntegrationRoleToTop();
  const applied = await runProvisioning({ transport, config: allConfig, guildId: GUILD_ID, mode: 'update', logger });
  assert.equal(applied.ok, true, JSON.stringify(applied.errors));
  assert.equal(applied.stage, 'ready');
  assert.equal(general.topic, allConfig.channels.find((channel) => channel.name === 'general').topic);
  assert.ok((BigInt(overwrite.allow) & PERMISSION_BITS.ViewChannel) !== 0n);
});

test('managed configured role is rejected and never moved', async () => {
  const transport = await readyForFull();
  const custom = transport.roles.find((role) => role.name === 'Khaos Operations Bot');
  custom.managed = true;
  const callsBefore = transport.calls.length;
  const result = await runSetup(transport);
  assert.equal(result.ok, false);
  assert.equal(result.stage, 'blocked');
  assert.ok(result.errors.some((error) => /managed by an integration/i.test(error)));
  assert.equal(transport.calls.length, callsBefore);
});

test('unmanaged role positions are not displaced and collisions are avoided', async () => {
  const transport = await readyForFull();
  const integration = transport.roles.find((role) => role.id === BOT_INTEGRATION_ROLE_ID);
  integration.position = 25;
  transport.roles.find((role) => role.id === EXISTING_ADMIN_ROLE_ID).position = 24;
  const unmanaged = { id: '777777777777777777', name: 'Unmanaged Observer', permissions: '0', color: 0, hoist: false, mentionable: false, position: 5, managed: false };
  transport.roles.push(unmanaged);

  const freeSlots = [1, 2, 3, 4];
  for (let p = 6; p <= 21; p += 1) freeSlots.push(p);
  const configuredByRank = config.roles.map((role) => transport.roles.find((entry) => entry.name === role.name));
  // Scramble configured role positions into the free slots.
  configuredByRank.forEach((role, index) => {
    role.position = freeSlots[index];
  });

  const result = await runSetup(transport);
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.equal(result.stage, 'ready');
  assert.ok(result.plan.rolePositions.length > 0, 'position changes were planned');
  assert.ok(result.plan.rolePositions.every((position) => position.position !== 5), 'unmanaged role slot is not targeted');
  assert.equal(unmanaged.position, 5, 'unmanaged role stays in place');
  const finalPositions = configuredByRank.map((role) => role.position);
  assert.equal(new Set(finalPositions).size, 20, 'configured roles have unique positions');
  assert.ok(finalPositions.every((position) => position !== 5));
  const report = verifyGuild(config, snapshotOf(transport));
  assert.equal(report.ok, true, JSON.stringify(report.checks.filter((c) => c.status === 'fail')));
});

test('API failure during provisioning is isolated, reported and recoverable on retry', async () => {
  const transport = await readyForFull({ failCreateChannel: 'mit-eecs' });
  const first = await runSetup(transport);
  assert.equal(first.ok, false);
  assert.equal(first.stage, 'blocked');
  assert.equal(first.applied.errors, 1);
  assert.ok(first.errors.some((e) => e.includes('mit-eecs')));
  assert.equal(first.applied.channelsCreated, config.channels.length - 1);
  assert.ok(transport.channels.some((c) => c.name === 'computer-science'), 'other channels were still created');
  const retry = await runSetup(transport);
  assert.equal(retry.ok, true);
  assert.equal(retry.stage, 'ready');
  assert.equal(retry.applied.channelsCreated, 1);
  const report = verifyGuild(config, snapshotOf(transport));
  assert.equal(report.ok, true, JSON.stringify(report.checks.filter((c) => c.status === 'fail')));
});

test('activation: activating a configured inactive category later adds it without code changes', async () => {
  const transport = await fullyProvisioned();
  const report = verifyGuild(config, snapshotOf(transport), 'KHAOS GROUP');
  assert.equal(report.ok, true);
  assert.equal(report.inventory.expectedCategories, 5);
  assert.equal(report.inventory.expectedChannels, 15);
  for (const cat of config.inactiveCategories) {
    assert.ok(!report.checks.some((c) => c.id === `category.${cat.name}`), `inactive category must not be checked: ${cat.name}`);
  }
  for (const ch of config.inactiveChannels) {
    assert.ok(!report.checks.some((c) => c.resource === `${ch.category} / ${ch.name}`), `inactive channel must not be checked: ${ch.name}`);
  }
  // Inactive resources that already exist on the server are not reported as unmanaged.
  const snapshotWithInactive = snapshotOf(transport);
  snapshotWithInactive.channels.push({ id: '666666666666666666', type: 4, name: '00 — EXECUTIVE OFFICE', parent_id: null, topic: '', position: 99, permission_overwrites: [] });
  const quiet = verifyGuild(config, snapshotWithInactive);
  assert.ok(!quiet.checks.some((c) => c.id === 'category.unmanaged.00 — EXECUTIVE OFFICE'));

  const dir = mkdtempSync(join(tmpdir(), 'khaos-activate-'));
  let activated;
  try {
    cpSync(configDir(), dir, { recursive: true });
    const path = join(dir, 'categories.json');
    const data = JSON.parse(readFileSync(path, 'utf8'));
    data.categories.find((c) => c.name === '15 — KHAOS ACADEMY').active = true;
    writeFileSync(path, JSON.stringify(data));
    activated = loadConfig(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  assert.equal(activated.categories.length, 6);
  const planned = buildPlan(activated, snapshotOf(transport));
  assert.ok(planned.categoryCreates.some((c) => c.name === '15 — KHAOS ACADEMY'));
  assert.equal(planned.channelCreates.length, activated.channels.length - 15);
  const activatedReport = verifyGuild(activated, snapshotOf(transport));
  assert.ok(activatedReport.checks.some((c) => c.id === 'category.15 — KHAOS ACADEMY' && c.status === 'fail'));
  assert.equal(activatedReport.inventory.expectedCategories, 6);
});

test('transport handles 429 rate limits and 5xx retries safely', async () => {
  const sleeps = [];
  let calls = 0;
  const responses = [
    () => new Response(JSON.stringify({ retry_after: 0.01 }), { status: 429, headers: { 'Content-Type': 'application/json' } }),
    () => new Response('server error', { status: 502 }),
    () => new Response(JSON.stringify({ id: GUILD_ID, name: 'KHAOS GROUP', features: ['COMMUNITY'] }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
  ];
  const transport = new HttpTransport({
    token: 'test-token-not-real',
    fetchImpl: async () => {
      const next = responses[calls];
      calls += 1;
      return next();
    },
    sleep: async (ms) => { sleeps.push(ms); },
    logger,
    maxRetries: 4,
  });
  const guild = await transport.getGuild(GUILD_ID);
  assert.equal(guild.name, 'KHAOS GROUP');
  assert.equal(calls, 3);
  assert.equal(sleeps.length, 2);
  assert.ok(sleeps[0] >= 50, 'waits for retry_after');
  assert.ok(sleeps[1] >= 250, 'backs off on 5xx');

  // Permanent failure returns a safe DiscordApiError, no token in message.
  const failing = new HttpTransport({
    token: 'super-secret-token',
    fetchImpl: async () => new Response(JSON.stringify({ message: 'Missing Access', code: 50001 }), { status: 403, headers: { 'Content-Type': 'application/json' } }),
    sleep: async () => {},
    logger,
    maxRetries: 1,
  });
  await assert.rejects(() => failing.getGuild(GUILD_ID), (err) => {
    assert.ok(err instanceof DiscordApiError);
    assert.equal(err.status, 403);
    assert.ok(!err.message.includes('super-secret-token'));
    return true;
  });

  // Too many rate limits stop cleanly.
  let limitedCalls = 0;
  const limited = new HttpTransport({
    token: 'x',
    fetchImpl: async () => {
      limitedCalls += 1;
      return new Response(JSON.stringify({ retry_after: 0.001 }), { status: 429, headers: { 'Content-Type': 'application/json' } });
    },
    sleep: async () => {},
    logger,
    maxRetries: 2,
  });
  await assert.rejects(() => limited.getGuild(GUILD_ID), /rate limit/);
  assert.equal(limitedCalls, 3);
  assert.equal(permissionsToBitfield(['ViewChannel', 'SendMessages']), PERMISSION_BITS.ViewChannel | PERMISSION_BITS.SendMessages);
  assert.equal(planSummary(buildPlan(config, { guildId: GUILD_ID, features: ['COMMUNITY'], roles: [], channels: [] })).conflicts, 0);
  const hierarchy = evaluateRoleHierarchy(config, { guildId: GUILD_ID, features: ['COMMUNITY'], roles: [], channels: [] });
  assert.equal(hierarchy.state, 'blocked');
});
