import type { DiscordConfig } from './config.ts';
import { buildPlan, evaluateRoleHierarchy, planSummary, type GuildSnapshot, type ProvisionPlan, type RoleHierarchyState } from './plan.ts';
import { DiscordApiError, fetchSnapshot, validateGuildId, type Logger, type Transport } from './transport.ts';
import { permissionsToBitfield } from '../../shared/contracts/permissions.ts';

export type ProvisionStage = RoleHierarchyState;

export interface AppliedCounts {
  rolesCreated: number;
  rolesUpdated: number;
  rolePositionsSet: number;
  categoriesCreated: number;
  categoriesUpdated: number;
  channelsCreated: number;
  channelsUpdated: number;
  overwritesUpdated: number;
  warnings: number;
  errors: number;
}

export interface ProvisionResult {
  ok: boolean;
  mode: 'setup' | 'update';
  dryRun: boolean;
  stage: ProvisionStage;
  plan: ProvisionPlan;
  summary: Record<string, number>;
  applied: AppliedCounts;
  errors: string[];
  warnings: string[];
  actionsRequired: string[];
}

export interface ProvisionOptions {
  transport: Transport;
  config: DiscordConfig;
  guildId: string;
  mode: 'setup' | 'update';
  dryRun?: boolean;
  logger: Logger;
}

function emptyApplied(): AppliedCounts {
  return {
    rolesCreated: 0,
    rolesUpdated: 0,
    rolePositionsSet: 0,
    categoriesCreated: 0,
    categoriesUpdated: 0,
    channelsCreated: 0,
    channelsUpdated: 0,
    overwritesUpdated: 0,
    warnings: 0,
    errors: 0,
  };
}

/**
 * Apply the configuration to a guild in safe stages.
 * - setup/update: create missing roles first and stop, so an administrator can position the
 *   integration-managed role and assign the custom bot role before any channel work.
 * - Continue only when bot identity, role hierarchy, permissions and position planning are ready.
 * - Role-position failure is fatal and stops before categories and channels.
 * - Never deletes channels, roles or messages. Never changes channel types. Never moves managed roles.
 */
export async function runProvisioning(options: ProvisionOptions): Promise<ProvisionResult> {
  const { transport, config, guildId, mode, logger } = options;
  const dryRun = Boolean(options.dryRun);
  validateGuildId(guildId);

  const initialSnapshot = await fetchSnapshot(transport, guildId);
  const initialPlan = buildPlan(config, initialSnapshot);
  const initialHierarchy = evaluateRoleHierarchy(config, initialSnapshot);
  const errors: string[] = [];
  const warnings: string[] = [];
  const applied = emptyApplied();

  if (initialPlan.conflicts.some((c) => c.kind === 'missing-community')) {
    const message = initialPlan.conflicts.find((c) => c.kind === 'missing-community')?.message ?? 'Community feature missing.';
    return { ok: false, mode, dryRun, stage: 'blocked', plan: initialPlan, summary: planSummary(initialPlan), applied, errors: [message], warnings, actionsRequired: [] };
  }

  if (initialHierarchy.state === 'blocked') {
    for (const conflict of initialPlan.conflicts) warnings.push(`${conflict.resource}: ${conflict.message}`);
    logger.info('provision.blocked', { mode, reasons: initialHierarchy.issues.length });
    applied.warnings = warnings.length;
    applied.errors = initialHierarchy.issues.length;
    return {
      ok: false,
      mode,
      dryRun,
      stage: 'blocked',
      plan: initialPlan,
      summary: planSummary(initialPlan),
      applied,
      errors: initialHierarchy.issues.map((issue) => issue.message),
      warnings,
      actionsRequired: [],
    };
  }

  if (dryRun) {
    for (const conflict of initialPlan.conflicts) warnings.push(`${conflict.resource}: ${conflict.message}`);
    const stage: ProvisionStage = initialHierarchy.state;
    logger.info('provision.dry-run', { mode, stage, summary: planSummary(initialPlan) });
    return {
      ok: stage === 'ready' && initialPlan.conflicts.length === 0,
      mode,
      dryRun: true,
      stage,
      plan: initialPlan,
      summary: planSummary(initialPlan),
      applied,
      errors: [],
      warnings,
      actionsRequired: initialHierarchy.actions,
    };
  }

  // Stage 1: bootstrap only the missing roles. Stop before categories, channels and overwrites.
  if (initialPlan.roleCreates.length > 0) {
    for (const role of initialPlan.roleCreates) {
      try {
        const created = await transport.createRole(guildId, {
          name: role.name,
          color: role.color,
          hoist: role.hoist,
          mentionable: role.mentionable,
          permissions: permissionsToBitfield(role.permissions).toString(),
        });
        applied.rolesCreated += 1;
        logger.info('provision.role-created', { name: role.name, id: created.id });
      } catch (err) {
        const message = `Role "${role.name}": ${err instanceof Error ? err.message : 'create failed'}`;
        errors.push(message);
        logger.error('provision.role-create-failed', { name: role.name, error: err instanceof Error ? err.message : 'unknown' });
      }
    }
    for (const conflict of initialPlan.conflicts) warnings.push(`${conflict.resource}: ${conflict.message}`);
    const stage: ProvisionStage = errors.length > 0 ? 'blocked' : 'bootstrap_required';
    applied.warnings = warnings.length;
    applied.errors = errors.length;
    logger.info('provision.bootstrap-finished', { mode, stage, rolesCreated: applied.rolesCreated, errors: errors.length });
    return {
      ok: false,
      mode,
      dryRun: false,
      stage,
      plan: initialPlan,
      summary: planSummary(initialPlan),
      applied,
      errors,
      warnings,
      actionsRequired: stage === 'bootstrap_required' ? initialHierarchy.actions : [],
    };
  }

  // Stage 2 readiness: all configured roles exist, but hierarchy or assignment is not ready.
  if (initialHierarchy.state === 'hierarchy_required') {
    for (const conflict of initialPlan.conflicts) warnings.push(`${conflict.resource}: ${conflict.message}`);
    applied.warnings = warnings.length;
    logger.info('provision.hierarchy-required', { mode, actions: initialHierarchy.actions.length });
    return {
      ok: false,
      mode,
      dryRun: false,
      stage: 'hierarchy_required',
      plan: initialPlan,
      summary: planSummary(initialPlan),
      applied,
      errors: [],
      warnings,
      actionsRequired: initialHierarchy.actions,
    };
  }

  const snapshot: GuildSnapshot = initialSnapshot;
  const plan = initialPlan;
  for (const conflict of plan.conflicts) warnings.push(`${conflict.resource}: ${conflict.message}`);

  // Apply role positions only after all hierarchy checks passed. Never continue on failure.
  if (plan.rolePositions.length > 0) {
    try {
      await transport.editRolePositions(guildId, plan.rolePositions.map((r) => ({ id: r.id, position: r.position })));
      applied.rolePositionsSet = plan.rolePositions.length;
      logger.info('provision.role-positions-updated', { count: plan.rolePositions.length });
    } catch (err) {
      const message = `Role positions could not be applied (${err instanceof DiscordApiError ? err.message : 'error'}). Provisioning stopped before categories and channels were created. Check the role hierarchy in Discord and run provisioning again.`;
      errors.push(message);
      logger.error('provision.role-positions-failed', { error: err instanceof Error ? err.message : 'unknown' });
      applied.errors = errors.length;
      applied.warnings = warnings.length;
      return { ok: false, mode, dryRun: false, stage: 'blocked', plan, summary: planSummary(plan), applied, errors, warnings, actionsRequired: [] };
    }
  }

  // Role field updates are allowed only in update mode, after hierarchy readiness.
  if (mode === 'update') {
    for (const update of plan.roleUpdates) {
      try {
        await transport.editRole(guildId, update.role.id, update.fields);
        applied.rolesUpdated += 1;
        logger.info('provision.role-updated', { name: update.role.name });
      } catch (err) {
        errors.push(`Role "${update.role.name}": ${err instanceof Error ? err.message : 'update failed'}`);
      }
    }
  }

  // 3. Create missing categories only after role hierarchy is ready.
  const categoryIds = new Map<string, string>();
  for (const ch of snapshot.channels) if (ch.type === 4) categoryIds.set(ch.name, ch.id);
  for (const category of plan.categoryCreates) {
    try {
      const created = await transport.createChannel(guildId, {
        name: category.name,
        type: 4,
        position: category.position,
        ...(snapshot.features.includes('COMMUNITY')
          ? { topic: `${category.description} | Category owner: configured in discord/provisioner/config/permissions.json.`.slice(0, 1024) }
          : {}),
      });
      categoryIds.set(category.name, created.id);
      applied.categoriesCreated += 1;
      logger.info('provision.category-created', { name: category.name, id: created.id });
    } catch (err) {
      errors.push(`Category "${category.name}": ${err instanceof Error ? err.message : 'create failed'}`);
      logger.error('provision.category-create-failed', { name: category.name, error: err instanceof Error ? err.message : 'unknown' });
    }
  }
  if (mode === 'update') {
    for (const update of plan.categoryUpdates) {
      try {
        await transport.editChannel(update.id, { ...(update.topic !== undefined ? { topic: update.topic } : {}) });
        applied.categoriesUpdated += 1;
        logger.info('provision.category-updated', { name: update.name });
      } catch (err) {
        errors.push(`Category "${update.name}": ${err instanceof Error ? err.message : 'update failed'}`);
      }
    }
  }

  // 4. Create missing channels.
  const roleIds = new Map<string, string>();
  const refreshedRoles = await transport.listRoles(guildId);
  for (const role of refreshedRoles) roleIds.set(role.name, role.id);

  for (const spec of plan.channelCreates) {
    const parentId = categoryIds.get(spec.parentName);
    if (!parentId) {
      errors.push(`Channel "${spec.channel.name}": parent category "${spec.parentName}" is missing. Skipped.`);
      continue;
    }
    const overwrites = spec.overwrites
      .map((ow) => {
        const id = ow.targetName === '@everyone' ? guildId : roleIds.get(ow.targetName);
        if (!id) return null;
        return { id, type: 0, allow: ow.allow, deny: ow.deny };
      })
      .filter((o): o is { id: string; type: number; allow: string; deny: string } => o !== null);
    const body: Record<string, unknown> = {
      name: spec.channel.name,
      type: spec.channel.discordType,
      parent_id: parentId,
      position: spec.position,
      permission_overwrites: overwrites,
    };
    if (spec.channel.type !== 'voice') body.topic = spec.channel.topic;
    try {
      const created = await transport.createChannel(guildId, body);
      applied.channelsCreated += 1;
      logger.info('provision.channel-created', { name: spec.channel.name, type: spec.channel.type, id: created.id });
    } catch (err) {
      errors.push(`Channel "${spec.channel.name}": ${err instanceof Error ? err.message : 'create failed'}`);
      logger.error('provision.channel-create-failed', { name: spec.channel.name, error: err instanceof Error ? err.message : 'unknown' });
    }
  }

  // 5. Update existing channels and overwrites (update mode only).
  if (mode === 'update') {
    const updatesById = new Map<string, { name: string; body: Record<string, unknown> }>();
    for (const update of plan.channelUpdates) {
      const body: Record<string, unknown> = {};
      if (update.parent_id) body.parent_id = update.parent_id;
      if (update.topic !== undefined) body.topic = update.topic;
      if (Object.keys(body).length === 0) continue;
      updatesById.set(update.id, { name: update.name, body });
    }
    // Channel updates are computed from the initial refreshed snapshot; IDs are stable.
    for (const [id, update] of updatesById) {
      try {
        await transport.editChannel(id, update.body);
        applied.channelsUpdated += 1;
        logger.info('provision.channel-updated', { name: update.name });
      } catch (err) {
        errors.push(`Channel "${update.name}": ${err instanceof Error ? err.message : 'update failed'}`);
      }
    }
    for (const ow of plan.overwriteUpdates) {
      try {
        await transport.editChannelOverwrite(ow.channelId, ow.targetId, { type: 0, allow: ow.allow, deny: ow.deny });
        applied.overwritesUpdated += 1;
      } catch (err) {
        errors.push(`Overwrite ${ow.channelName} / ${ow.targetName}: ${err instanceof Error ? err.message : 'update failed'}`);
      }
    }

    // After role creation, overwrites for roles that did not exist during the first
    // plan pass may still be missing. Re-run the plan once and apply remaining overwrites.
    const after = await fetchSnapshot(transport, guildId);
    const remaining = buildPlan(config, after);
    for (const ow of remaining.overwriteUpdates) {
      try {
        await transport.editChannelOverwrite(ow.channelId, ow.targetId, { type: 0, allow: ow.allow, deny: ow.deny });
        applied.overwritesUpdated += 1;
      } catch (err) {
        errors.push(`Overwrite ${ow.channelName} / ${ow.targetName}: ${err instanceof Error ? err.message : 'update failed'}`);
      }
    }
    for (const update of remaining.channelUpdates) {
      if (updatesById.has(update.id)) continue;
      const body: Record<string, unknown> = {};
      if (update.parent_id) body.parent_id = update.parent_id;
      if (update.topic !== undefined) body.topic = update.topic;
      if (Object.keys(body).length === 0) continue;
      try {
        await transport.editChannel(update.id, body);
        applied.channelsUpdated += 1;
      } catch (err) {
        errors.push(`Channel "${update.name}": ${err instanceof Error ? err.message : 'update failed'}`);
      }
    }
  }

  applied.warnings = warnings.length;
  applied.errors = errors.length;
  const ok = errors.length === 0 && !plan.conflicts.some((c) => c.kind === 'missing-community');
  const stage: ProvisionStage = ok ? 'ready' : 'blocked';
  logger.info('provision.finished', { mode, ok, stage, applied, errors: errors.length, warnings: warnings.length });
  return { ok, mode, dryRun: false, stage, plan, summary: planSummary(plan), applied, errors, warnings, actionsRequired: [] };
}
