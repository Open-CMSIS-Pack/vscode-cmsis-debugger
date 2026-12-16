/**
 * Copyright 2026 Arm Limited
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// generated with AI

import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

describe('download-security-policy', () => {
  let workspace: string;
  let policyPath: string;
  let scriptPath: string;

  beforeEach(() => {
    workspace = mkdtempSync(join(tmpdir(), 'cmsis-security-policy-'));
    policyPath = join(workspace, 'SECURITY.md');
    const scriptsDirectory = join(workspace, 'scripts');
    mkdirSync(scriptsDirectory);
    scriptPath = join(scriptsDirectory, 'download-security-policy.mjs');
    copyFileSync(join(__dirname, 'download-security-policy.mjs'), scriptPath);
  });

  afterEach(() => {
    rmSync(workspace, { recursive: true, force: true });
  });

  /** Runs the packaging helper in a temporary checkout with a controlled fetch implementation. */
  function runWithFetch(fetchImplementation: string) {
    const preload = `data:text/javascript,${encodeURIComponent(`globalThis.fetch = ${fetchImplementation}`)}`;
    return spawnSync(process.execPath, ['--import', preload, scriptPath], {
      cwd: workspace,
      encoding: 'utf8',
    });
  }

  it('writes the shared policy to the workspace root', () => {
    const policy = '# Reporting vulnerabilities\n';
    const result = runWithFetch(`async () => new Response(${JSON.stringify(policy)})`);

    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(readFileSync(policyPath, 'utf8')).toBe(policy);
  });

  it('keeps an existing policy and skips the download', () => {
    const policy = '# Local policy\n';
    writeFileSync(policyPath, policy);
    const result = runWithFetch('async () => { throw new Error("Unexpected fetch"); }');

    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(readFileSync(policyPath, 'utf8')).toBe(policy);
  });

  it.each([
    ['async () => new Response(null, { status: 404 })', 'HTTP 404'],
    ['async () => new Response(" ")', 'is empty'],
  ])('fails packaging without leaving a policy when the response is invalid', (fetchImplementation, message) => {
    const result = runWithFetch(fetchImplementation);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(message);
    expect(existsSync(policyPath)).toBe(false);
  });
});
