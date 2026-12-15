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

// Stage the organization security policy for inclusion in the VSIX.

import { statSync } from 'node:fs';
import { link, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The raw Markdown file maintained by Open-CMSIS-Pack. */
const POLICY_URL = 'https://raw.githubusercontent.com/Open-CMSIS-Pack/.github/main/SECURITY.md';

/** The repository-root policy file collected by VSCE. */
const POLICY_PATH = fileURLToPath(new URL('../SECURITY.md', import.meta.url));

/** Downloads the policy when absent and publishes only a complete local copy. */
async function downloadSecurityPolicy() {
  const existingPolicy = statSync(POLICY_PATH, { throwIfNoEntry: false });
  if (existingPolicy) {
    if (!existingPolicy.isFile()) {
      throw new Error(`Expected a file at ${POLICY_PATH}`);
    }

    return;
  }

  const response = await fetch(POLICY_URL, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) {
    throw new Error(`Could not download ${POLICY_URL} (HTTP ${response.status})`);
  }

  const policy = await response.text();
  if (!policy.trim()) {
    throw new Error(`The security policy at ${POLICY_URL} is empty`);
  }

  const temporaryDirectory = await mkdtemp(fileURLToPath(new URL('.security-policy-', import.meta.url)));
  try {
    const temporaryPolicy = join(temporaryDirectory, 'SECURITY.md');
    await writeFile(temporaryPolicy, policy);
    // Publish atomically without replacing a file created by another packager.
    await link(temporaryPolicy, POLICY_PATH);
  } catch (error) {
    if (error.code !== 'EEXIST' || !statSync(POLICY_PATH).isFile()) {
      throw error;
    }
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
}

await downloadSecurityPolicy();
