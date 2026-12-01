import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const workerDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const scriptPath = resolve(workerDir, 'scripts/bootstrap-platform.mjs');
const requiredEnv = {
  BOOTSTRAP_ORG_ID: 'org-test',
  BOOTSTRAP_ORG_NAME: 'Test Organization',
  BOOTSTRAP_ORG_SLUG: 'test-org',
  BOOTSTRAP_USER_ID: 'user-test',
  BOOTSTRAP_USER_NAME: 'Test Owner',
  BOOTSTRAP_USER_EMAIL: 'owner@example.test',
  BOOTSTRAP_PROJECT_ID: 'project-test',
  BOOTSTRAP_PROJECT_NAME: 'Test Project',
};

function withPnpmShim(run) {
  const dir = mkdtempSync(join(tmpdir(), 'bootstrap-safety-'));
  try {
    const shim = join(dir, 'pnpm');
    writeFileSync(shim, `#!/bin/sh\nexec "${process.execPath}" -e 'process.stdout.write(JSON.stringify(process.argv.slice(1)) + String.fromCharCode(10))' "$@"\n`);
    chmodSync(shim, 0o755);
    return run({ dir, path: `${dir}:${process.env.PATH || ''}` });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('platform bootstrap safety', () => {
  it('defaults to local D1 and uses the repository-pinned Wrangler without upserts', () => {
    withPnpmShim(({ path }) => {
      const env = { ...process.env, ...requiredEnv, PATH: path };
      delete env.D1_REMOTE;
      const result = spawnSync(process.execPath, [scriptPath], { cwd: workerDir, env, encoding: 'utf8' });
      expect(result.status).toBe(0);
      const commandLine = result.stdout.split('\n').find(line => line.startsWith('["exec","wrangler"'));
      const args = JSON.parse(commandLine);
      expect(args.slice(0, 2)).toEqual(['exec', 'wrangler']);
      expect(args).not.toContain('--remote');
      const sql = args[args.indexOf('--command') + 1];
      expect(sql).toContain('INSERT INTO organizations');
      expect(sql).toContain('SELECT NULL, NULL, NULL, NULL');
      expect(sql).not.toContain('ON CONFLICT');
    });
  });

  it('requires explicit confirmation before any remote bootstrap', () => {
    withPnpmShim(({ path }) => {
      const env = { ...process.env, ...requiredEnv, PATH: path, D1_REMOTE: 'true' };
      delete env.BOOTSTRAP_REMOTE_CONFIRM;
      const result = spawnSync(process.execPath, [scriptPath], { cwd: workerDir, env, encoding: 'utf8' });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('Remote bootstrap requires');
      expect(result.stdout).not.toContain('["exec","wrangler"');
    });
  });

  it('refuses the configured production D1 target even with remote confirmation', () => {
    withPnpmShim(({ path }) => {
      const env = {
        ...process.env,
        ...requiredEnv,
        PATH: path,
        D1_REMOTE: 'true',
        BOOTSTRAP_REMOTE_CONFIRM: 'I_HAVE_VERIFIED_THE_TARGET',
        D1_TARGET: 'agri-field-db',
      };
      const result = spawnSync(process.execPath, [scriptPath], { cwd: workerDir, env, encoding: 'utf8' });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('Refusing remote bootstrap');
      expect(result.stdout).not.toContain('["exec","wrangler"');
    });
  });
});
