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

import { execFile as execFileCallback } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';

/** Promise-based runner for isolated ESM test processes. */
const execFile = promisify(execFileCallback);
/** Module URL loaded by the child process without mocking the helper implementation. */
const MODULE_URL = pathToFileURL(path.resolve('scripts/workflow-assets.ts')).href;
/** CLI entry point loaded after configuring the child process fixtures. */
const CLI_URL = pathToFileURL(path.resolve('scripts/download-tools.ts')).href;
/** Stable commit shared by matching workflow runs and the dependency PR fixture. */
const HEAD = 'a'.repeat(40);
/** ZIP archive with a single root-level pyocd file containing the text "binary fixture". */
const PYOCD_ZIP = 'UEsDBBQAAAAAAAAAIQD2yRSqDgAAAA4AAAAFAAAAcHlvY2RiaW5hcnkgZml4dHVyZVBLAQIUAxQAAAAAAAAAIQD2yRSqDgAAAA4AAAAFAAAAAAAAAAAAAACAAQAAAABweW9jZFBLBQYAAAAAAQABADMAAAAxAAAAAAA=';

/** Supplies GitHub Actions and PR responses in isolated Node processes. */
const WORKFLOW_API_FIXTURE = `
    const fixture = JSON.parse(process.argv[1]);
    const workflowApi = {
        pulls: { get: async () => ({ data: { number: 12, state: fixture.prState ?? 'open',
            head: { sha: '${HEAD}', repo: { full_name: 'fork/repo' } } } }) },
        actions: {
            listWorkflowRuns: async () => {
                if (fixture.apiError) throw new Error('HTTP 403');
                return { data: { workflow_runs: fixture.runs } };
            },
            listWorkflowRunArtifacts: async ({ run_id }) => ({ data: { artifacts: fixture.artifacts[run_id] ?? [] } })
        }
    };
`;

interface RunFixture {
    id: number;
    created_at: string;
    run_started_at: string;
    run_attempt: number;
    head_branch: string;
    head_sha: string;
    conclusion: string;
    event: string;
    head_repository: { full_name: string };
    pull_requests: { number: number; head: { sha: string } }[];
}
interface ArtifactFixture {
    id: number;
    name: string;
    expired: boolean;
    created_at: string;
    expires_at: string;
}
interface Fixture {
    runs: RunFixture[];
    artifacts: Record<number, ArtifactFixture[]>;
    prNumber?: number;
    prState?: string;
    fallback?: boolean;
    apiError?: boolean;
}
interface Result { version?: string; cache?: string; error?: string; release?: boolean }

/** Exercises the actual ESM helper subclass in a fresh process with fixture-backed GitHub APIs. */
async function resolve(fixture: Fixture): Promise<Result> {
    const driver = `
        const { WorkflowArchiveAsset, chooseAsset } = await import(${JSON.stringify(MODULE_URL)});
        ${WORKFLOW_API_FIXTURE}
        console.log = () => {};
        class FixtureAsset extends WorkflowArchiveAsset {
            async getOctokit() {
                return { rest: workflowApi };
            }
        }
        const asset = new FixtureAsset('org', 'repo', 'ci.yml', 'tool-linux-x64', fixture.prNumber);
        try {
            const selected = fixture.fallback ? await chooseAsset({ release: true }, asset, fixture.prNumber !== undefined) : asset;
            process.stdout.write(JSON.stringify(selected.release ? { release: true } :
                { version: await selected.version, cache: await selected.cacheId }));
        } catch (error) { process.stdout.write(JSON.stringify({ error: error.message })); }
        finally { await asset.dispose(); }
    `;
    const result = await execFile(process.execPath, ['--import', 'tsx', '--input-type=module', '--eval', driver, JSON.stringify(fixture)]);
    return JSON.parse(result.stdout) as Result;
}
/** Builds a successful main-branch run with optional scenario-specific overrides. */
function run(id: number, overrides: Partial<RunFixture> = {}): RunFixture {
    return { id, created_at: `2026-10-${String(id).padStart(2, '0')}T00:00:00Z`,
        run_started_at: '2026-10-01T00:00:00Z', run_attempt: 1, head_branch: 'main', head_sha: HEAD,
        conclusion: 'success', event: 'push', head_repository: { full_name: 'org/repo' }, pull_requests: [], ...overrides };
}
/** Builds an available platform artifact with optional scenario-specific overrides. */
function artifact(id: number, overrides: Partial<ArtifactFixture> = {}): ArtifactFixture {
    return { id, name: 'tool-linux-x64', expired: false, created_at: '2026-10-02T00:00:00Z', expires_at: '2099-01-01T00:00:00Z', ...overrides };
}

/** Runs the CLI with an isolated manifest and installs an archive from fixture-backed GitHub responses. */
async function downloadPyocd(pin: string, fixture: Fixture, ...args: string[]): Promise<string> {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'download-tools-'));
    try {
        await fs.writeFile(path.join(directory, 'package.json'), JSON.stringify({ cmsis: { pyocd: pin } }));
        const driver = `
            import assert from 'node:assert/strict';
            import fs from 'node:fs/promises';
            import { GitHubReleaseAsset } from '@open-cmsis-pack/vsce-helper';
            const { WorkflowArchiveAsset } = await import(${JSON.stringify(MODULE_URL)});
            const archive = Buffer.from('${PYOCD_ZIP}', 'base64');
            ${WORKFLOW_API_FIXTURE}
            workflowApi.actions.downloadArtifact = async ({ artifact_id, archive_format }) => {
                assert.equal(archive_format, 'zip');
                assert.ok(Object.values(fixture.artifacts).flat().some(artifact => artifact.id === artifact_id));
                return { data: archive };
            };
            WorkflowArchiveAsset.prototype.getOctokit = async () => ({ rest: workflowApi });
            GitHubReleaseAsset.prototype.getOctokit = async () => ({ rest: { repos: {
                listReleases: async () => ({ data: [{ id: 1, tag_name: 'v0.46.1' }] }),
                listReleaseAssets: async () => ({ data: [{ name: 'pyocd-linux-0.46.1.zip', url: 'https://example.test/pyocd.zip' }] })
            } } });
            GitHubReleaseAsset.prototype.downloadFile = async (_url, destination) => {
                await fs.writeFile(destination, archive);
                return destination;
            };
            process.chdir(process.argv[2]);
            // Node's argument parser starts at argv[1] under --eval.
            process.argv.splice(1, 2, 'pyocd', '--target', 'linux-x64', '--no-cache');
            await import(${JSON.stringify(CLI_URL)});
        `;
        await execFile(process.execPath, ['--import', 'tsx', '--input-type=module', '--eval', driver,
            JSON.stringify(fixture), directory, ...args]);

        const toolDirectory = path.join(directory, 'tools', 'pyocd');
        expect(await fs.readFile(path.join(toolDirectory, 'pyocd'), 'utf8')).toBe('binary fixture');
        return await fs.readFile(path.join(toolDirectory, 'version.txt'), 'utf8');
    } finally {
        await fs.rm(directory, { recursive: true, force: true });
    }
}

describe('helper workflow asset selection', () => {
    it('uses the newest successful main artifact without comparing its source with a release', async () => {
        const result = await resolve({ runs: [run(1), run(4, { conclusion: 'failure' }), run(3, { head_branch: 'feature' }), run(2)],
            artifacts: { 1: [artifact(10)], 2: [artifact(20)] } });
        expect(result.version).toBe('ci.yml@2/1/20');
    });
    it.each(['pull_request', 'pull_request_target'])('does not select a %s run whose branch is named main for nightly', async event => {
        const result = await resolve({ runs: [run(2, { event }), run(1)], artifacts: { 1: [artifact(10)], 2: [artifact(20)] } });
        expect(result.version).toBe('ci.yml@1/1/10');
    });
    it.each([
        { expired: true }, { expires_at: '2000-01-01T00:00:00Z' }, { name: 'wrong-platform' }, { created_at: '2026-09-01T00:00:00Z' },
    ])('skips unavailable or wrong artifacts: %p', async invalid => {
        const result = await resolve({ runs: [run(2), run(1)], artifacts: { 1: [artifact(10)], 2: [artifact(20, invalid)] } });
        expect(result.version).toBe('ci.yml@1/1/10');
    });
    it('matches a PR number and its current head, including merge checkouts', async () => {
        const result = await resolve({ prNumber: 12, runs: [
            run(4, { event: 'pull_request', pull_requests: [{ number: 99, head: { sha: HEAD } }] }),
            run(3, { event: 'pull_request', pull_requests: [{ number: 12, head: { sha: 'stale' } }] }),
            run(2, { event: 'pull_request', head_sha: 'merge-sha', pull_requests: [{ number: 12, head: { sha: HEAD } }] }),
        ], artifacts: { 2: [artifact(20)], 3: [artifact(30)], 4: [artifact(40)] } });
        expect(result.version).toBe('ci.yml@2/1/20');
    });
    it('accepts an explicitly dispatched PR-head build in the matching source repository', async () => {
        const result = await resolve({ prNumber: 12, runs: [run(3, { event: 'workflow_dispatch' }),
            run(2, { event: 'workflow_dispatch', head_repository: { full_name: 'fork/repo' } })], artifacts: { 2: [artifact(20)], 3: [artifact(30)] } });
        expect(result.version).toBe('ci.yml@2/1/20');
    });
    it('rejects closed PRs', async () => {
        expect((await resolve({ prNumber: 12, prState: 'closed', runs: [], artifacts: {} })).error).toContain('not open');
    });
    it('falls back only for missing nightly artifacts', async () => {
        expect(await resolve({ runs: [], artifacts: {}, fallback: true })).toEqual({ release: true });
        expect((await resolve({ runs: [], artifacts: {}, fallback: true, apiError: true })).error).toBe('HTTP 403');
        expect((await resolve({ runs: [], artifacts: {}, fallback: true, prNumber: 12 })).error).toContain('PR #12');
    });
    it('includes attempt and artifact ID in version and cache identity', async () => {
        const result = await resolve({ runs: [run(2, { run_attempt: 3 })], artifacts: { 2: [artifact(23)] } });
        expect(result).toEqual({ version: 'ci.yml@2/3/23', cache: 'org/repo/ci.yml@2/3/23' });
    });
});

describe('tool channel CLI', () => {
    it('downloads the fixed release by default and falls back to it when the nightly channel has no artifact', async () => {
        const fixture = { runs: [], artifacts: {} };
        await expect(downloadPyocd('pyocd/pyOCD@0.46.1', fixture)).resolves.toBe('v0.46.1');
        await expect(downloadPyocd('pyocd/pyOCD@0.46.1', fixture, '--channel', 'nightly')).resolves.toBe('v0.46.1');
    });

    it('downloads the latest matching workflow archive for a nightly pin with no channel flag', async () => {
        const fixture = {
            runs: [run(1), run(2)],
            artifacts: {
                1: [artifact(10, { name: 'pyocd-linux-0.47.0.dev1' })],
                2: [
                    artifact(20, { name: 'pyocd-linux-arm64-0.47.0.dev2' }),
                    artifact(21, { name: 'pyocd-linux-0.47.0.dev2' }),
                ],
            },
        };
        await expect(downloadPyocd('pyocd/pyOCD@nightly', fixture)).resolves.toBe('nightly.yaml@2/1/21');
    });

    it('uses the dependency PR archive when the PR channel overrides a nightly pin', async () => {
        const fixture = {
            runs: [run(2), run(1, { event: 'pull_request', pull_requests: [{ number: 12, head: { sha: HEAD } }] })],
            artifacts: {
                1: [artifact(10, { name: 'pyocd-linux-0.47.0.dev1' })],
                2: [artifact(20, { name: 'pyocd-linux-0.47.0.dev2' })],
            },
        };
        await expect(downloadPyocd('pyocd/pyOCD@nightly', fixture, '--channel', 'pr', '--pyocd-pr', '12'))
            .resolves.toBe('nightly.yaml@1/1/10');
    });

    it('fails with the workflow error when a nightly pin has no available artifact', async () => {
        await expect(downloadPyocd('pyocd/pyOCD@nightly', { runs: [], artifacts: {} })).rejects.toMatchObject({
            code: 1,
            stderr: expect.stringContaining('No successful pyocd/pyOCD/nightly.yaml run'),
        });
    });

    it.each([
        ['--channel', 'invalid'], ['--channel', 'release', '--pyts-pr', '12'],
        ['--channel', 'pr'], ['--channel', 'pr', '--pyts-pr', '-1'], ['--channel', 'pr', '--pyts-pr', '0'],
    ])('rejects invalid selection without downloads: %p', async (...args) => {
        await expect(execFile(process.execPath, ['--import', 'tsx', 'scripts/download-tools.ts', ...args])).rejects.toThrow();
    });
});
