import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { loadConfig, type DiscordConfig } from './config.ts';
import { createLogger } from './logger.ts';
import { HttpTransport, type Transport, validateGuildId } from './transport.ts';
import { runProvisioning, type ProvisionResult } from './provisioner.ts';
import { fetchSnapshot } from './transport.ts';
import { verifyGuild, type VerificationReport } from './verify.ts';
import { formatReportMarkdown, writeReport } from './report.ts';

export const discordRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export function loadEnv(): void {
  dotenv.config({ path: join(discordRoot, '.env') });
}

export interface CliOptions {
  dryRun: boolean;
  yes: boolean;
  outDir?: string;
}

export function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = { dryRun: false, yes: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--yes' || arg === '-y') opts.yes = true;
    else if (arg === '--out') opts.outDir = argv[++i];
    else if (arg === '--help' || arg === '-h') {
      console.log('Options: --dry-run  --yes  --out <dir>');
      process.exit(0);
    } else {
      console.error(`Unknown option: ${arg}`);
      process.exit(2);
    }
  }
  return opts;
}

export interface Runtime {
  config: DiscordConfig;
  transport: Transport;
  guildId: string;
  logger: ReturnType<typeof createLogger>;
}

export function getRuntime(options: { requireGuild?: boolean } = {}): Runtime {
  loadEnv();
  const token = (process.env.DISCORD_BOT_TOKEN ?? '').trim();
  const guildId = (process.env.DISCORD_GUILD_ID ?? '').trim();
  if (!token) {
    throw new Error('DISCORD_BOT_TOKEN is missing. Create discord/.env from discord/.env.example and add your bot token. Never commit the token.');
  }
  if (options.requireGuild !== false) {
    if (!guildId) throw new Error('DISCORD_GUILD_ID is missing. Add the KHAOS GROUP server ID to discord/.env.');
    validateGuildId(guildId);
  }
  const logger = createLogger();
  const transport = new HttpTransport({ token, logger });
  const config = loadConfig();
  return { config, transport, guildId, logger };
}

export async function runCliProvision(mode: 'setup' | 'update', argv: string[]): Promise<void> {
  const opts = parseArgs(argv);
  let runtime: Runtime;
  try {
    runtime = getRuntime();
  } catch (err) {
    console.error(`Configuration error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(2);
  }
  const { config, transport, guildId, logger } = runtime;

  // Always show the current plan first.
  const dry: ProvisionResult = await runProvisioning({ transport, config, guildId, mode, dryRun: true, logger });
  printPlan(dry);
  if (dry.stage === 'blocked') {
    console.error('Plan blocked by configuration, identity or role hierarchy errors. Nothing was changed.');
    process.exit(1);
  }
  if (opts.dryRun) {
    console.log('Dry run only. No changes were made.');
    return;
  }
  if (dry.stage === 'hierarchy_required') {
    console.error('Administrator action is required before provisioning can continue. Nothing was changed.');
    process.exit(1);
  }
  if (!opts.yes) {
    console.log(`No changes made. Re-run with --yes to apply this ${mode} plan. Existing resources are never deleted or overwritten by setup.`);
    process.exit(2);
  }
  const result = await runProvisioning({ transport, config, guildId, mode, dryRun: false, logger });
  console.log(
    JSON.stringify(
      { ok: result.ok, mode: result.mode, stage: result.stage, applied: result.applied, errors: result.errors, warnings: result.warnings, actionsRequired: result.actionsRequired },
      null,
      2,
    ),
  );
  if (!result.ok) {
    if (result.actionsRequired.length > 0) {
      console.error('Administrator action is required:');
      for (const action of result.actionsRequired) console.error(`  - ${action}`);
    }
    process.exit(1);
  }
}

function printPlan(result: ProvisionResult): void {
  console.log(`Plan (${result.mode}${result.dryRun ? ', dry run' : ''}):`);
  console.log(`  Stage: ${result.stage}`);
  for (const [key, value] of Object.entries(result.summary)) {
    if (key !== 'conflicts') console.log(`  ${key}: ${value}`);
  }
  for (const conflict of result.plan.conflicts) console.log(`  CONFLICT [${conflict.kind}] ${conflict.resource}: ${conflict.message}`);
  for (const warning of result.warnings) console.log(`  WARNING: ${warning}`);
  for (const error of result.errors) console.log(`  ERROR: ${error}`);
  for (const action of result.actionsRequired) console.log(`  ACTION REQUIRED: ${action}`);
}

export function printReportSummary(report: VerificationReport): void {
  console.log(`Verification ${report.ok ? 'PASSED' : 'FAILED'}: ${report.counts.pass} passed, ${report.counts.fail} failed, ${report.counts.warn} warnings (${report.counts.total} checks).`);
  for (const check of report.checks.filter((c) => c.status !== 'pass')) {
    console.log(`  [${check.status.toUpperCase()}] ${check.id} — ${check.resource}: ${check.detail}`);
  }
}

export async function runCliVerify(argv: string[], writeFiles = true): Promise<VerificationReport> {
  const opts = parseArgs(argv);
  let runtime: Runtime;
  try {
    runtime = getRuntime();
  } catch (err) {
    console.error(`Configuration error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(2);
  }
  const { config, transport, guildId, logger } = runtime;
  const snapshot = await fetchSnapshot(transport, guildId);
  const guild = await transport.getGuild(guildId);
  const report = verifyGuild(config, snapshot, guild.name);
  printReportSummary(report);
  if (writeFiles) {
    const dir = opts.outDir ?? join(discordRoot, 'reports');
    const paths = writeReport(report, dir);
    console.log(`Report written: ${paths.markdownPath}`);
    console.log(`Report JSON: ${paths.jsonPath}`);
  }
  if (!report.ok) process.exitCode = 1;
  return report;
}

export { formatReportMarkdown };
