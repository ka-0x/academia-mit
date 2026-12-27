import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { VerificationReport } from './verify.ts';

export function formatReportMarkdown(report: VerificationReport): string {
  const lines: string[] = [];
  lines.push(`# KHAOS GROUP Discord verification report`);
  lines.push('');
  lines.push(`- Generated: ${report.generatedAt}`);
  lines.push(`- Guild: ${report.guildName || '(name not returned)'} (\`${report.guildId}\`)`);
  lines.push(`- Result: **${report.ok ? 'PASS' : 'FAIL'}** — ${report.counts.pass} passed, ${report.counts.fail} failed, ${report.counts.warn} warnings (${report.counts.total} checks)`);
  lines.push('');
  lines.push('## Inventory');
  lines.push('');
  lines.push('| Resource | Expected | Found |');
  lines.push('| --- | ---: | ---: |');
  lines.push(`| Categories | ${report.inventory.expectedCategories} | ${report.inventory.foundCategories} |`);
  lines.push(`| Channels | ${report.inventory.expectedChannels} | ${report.inventory.foundChannels} |`);
  lines.push(`| Roles | ${report.inventory.expectedRoles} | ${report.inventory.foundRoles} |`);
  for (const [type, counts] of Object.entries(report.inventory.channelTypes)) {
    lines.push(`| ${type} channels | ${counts.expected} | ${counts.found} |`);
  }
  lines.push('');
  lines.push('## Checks by area');
  lines.push('');
  lines.push('| Area | Pass | Fail | Warn |');
  lines.push('| --- | ---: | ---: | ---: |');
  for (const area of ['guild', 'roles', 'categories', 'channels', 'permissions']) {
    const list = report.checks.filter((c) => c.area === area);
    lines.push(`| ${area} | ${list.filter((c) => c.status === 'pass').length} | ${list.filter((c) => c.status === 'fail').length} | ${list.filter((c) => c.status === 'warn').length} |`);
  }
  lines.push('');
  const problems = report.checks.filter((c) => c.status !== 'pass');
  lines.push(`## Problems (${problems.length})`);
  lines.push('');
  if (problems.length === 0) {
    lines.push('No failures or warnings.');
  } else {
    for (const check of problems) {
      lines.push(`- **${check.status.toUpperCase()}** \`${check.id}\` — ${check.resource}: ${check.detail}`);
    }
  }
  lines.push('');
  lines.push('## Notes');
  lines.push('');
  lines.push('- This report checks Discord server state against `discord/provisioner/config/*.json`.');
  lines.push('- Channel access is verified from explicit role overwrites. Unmanaged roles, categories and channels are reported as warnings and are left untouched.');
  lines.push('- The bot role has management permissions but no Administrator permission.');
  lines.push('');
  return lines.join('\n');
}

export function writeReport(report: VerificationReport, dir: string): { jsonPath: string; markdownPath: string } {
  mkdirSync(dir, { recursive: true });
  const stamp = report.generatedAt.replace(/[:.]/g, '-');
  const jsonPath = join(dir, `verification-${stamp}.json`);
  const markdownPath = join(dir, 'latest-verification.md');
  writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  writeFileSync(markdownPath, `${formatReportMarkdown(report)}\n`, 'utf8');
  return { jsonPath, markdownPath };
}
