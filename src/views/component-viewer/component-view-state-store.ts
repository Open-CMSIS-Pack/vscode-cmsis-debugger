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

import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { lock } from 'proper-lockfile';
import { BranchState, isRecord, isViewerState, ViewerState } from './component-view-state';

export const VIEW_STATE_FILENAME = 'component-view-state.json';

export interface StateTarget {
    solution: string;
    target: string;
    processor: string;
}

interface StoredEntry {
    viewer: string;
    processor: string;
    state: ViewerState;
    changed: Record<string, number>;
}

interface StateFile {
    version: 1;
    solution: string;
    target: string;
    entries: StoredEntry[];
    resets: Record<string, number>;
}

function timestamps(value: unknown): value is Record<string, number> {
    return isRecord(value) && Object.values(value).every(time => typeof time === 'number' && Number.isFinite(time));
}

function entry(value: unknown): value is StoredEntry {
    return isRecord(value) && typeof value.viewer === 'string' && typeof value.processor === 'string'
        && isViewerState(value.state) && timestamps(value.changed);
}

function missing(error: unknown): boolean {
    return isRecord(error) && error.code === 'ENOENT';
}

function owner(target: StateTarget): string {
    return path.basename(target.solution).replace(/\.csolution\.ya?ml$/i, '');
}

function assertComponent(name: string): void {
    // Names become one filesystem component on every supported platform.
    // eslint-disable-next-line no-control-regex
    if (!name || name === '.' || name === '..' || /[<>:"/\\|?*\u0000-\u001f]/u.test(name)) {
        throw new Error('Invalid CMSIS target directory name');
    }
}

export function targetDirectory(target: StateTarget): string {
    assertComponent(owner(target));
    assertComponent(target.target);
    return path.join(path.dirname(target.solution), '.cmsis', owner(target) + '+' + target.target);
}

// All file operations below use the verified solution directory and validated child names.
/* eslint-disable security/detect-non-literal-fs-filename */
async function safeDirectory(parent: string, name: string, create: boolean): Promise<string> {
    const dir = path.join(parent, name);
    if (create) {
        try {
            await fs.mkdir(dir);
        } catch (error) {
            if (!isRecord(error) || error.code !== 'EEXIST') throw error;
        }
    }
    const stat = await fs.lstat(dir);
    if (!stat.isDirectory() || !(await fs.readdir(parent)).includes(name)) {
        throw new Error('Ambiguous or linked view state directory: ' + dir);
    }
    return dir;
}

async function fileFor(target: StateTarget, create: boolean): Promise<string> {
    const dir = targetDirectory(target);
    const solution = await fs.realpath(target.solution);
    if (path.basename(solution) !== path.basename(target.solution) || !(await fs.lstat(target.solution)).isFile()) {
        throw new Error('Invalid solution file: ' + target.solution);
    }
    const cmsis = await safeDirectory(path.dirname(solution), '.cmsis', create);
    const targetDir = await safeDirectory(cmsis, path.basename(dir), create);
    return path.join(targetDir, VIEW_STATE_FILENAME);
}

async function readFile(file: string, target: StateTarget, writable = false): Promise<StateFile> {
    try {
        if (!(await fs.lstat(file)).isFile()) throw new Error('Invalid view state file: ' + file);
        if (writable) await fs.access(file, fs.constants.W_OK);
        const data: unknown = JSON.parse(await fs.readFile(file, 'utf8'));
        if (isRecord(data) && data.version === 1 && data.solution === owner(target) && data.target === target.target
            && Array.isArray(data.entries) && data.entries.every(entry) && timestamps(data.resets)) {
            return { version: 1, solution: data.solution, target: data.target, entries: data.entries, resets: data.resets };
        }
        throw new Error('Unsupported or ambiguous view state file: ' + file);
    } catch (error) {
        if (!missing(error)) throw error;
        return { version: 1, solution: owner(target), target: target.target, entries: [], resets: {} };
    }
}

export async function readViewState(target: StateTarget, viewer: string): Promise<ViewerState | undefined> {
    try {
        const data = await readFile(await fileFor(target, false), target);
        return data.entries.find(item => item.viewer === viewer && item.processor === target.processor)?.state
            ?? (Object.hasOwn(data.resets, viewer) ? {} : undefined);
    } catch (error) {
        if (missing(error)) return undefined;
        throw error;
    }
}

async function modify(target: StateTarget, change: (data: StateFile) => void): Promise<void> {
    const file = await fileFor(target, true);
    let lostLock: Error | undefined;
    const release = await lock(file, {
        realpath: false, retries: { retries: 20, minTimeout: 10, maxTimeout: 150 },
        onCompromised: error => { lostLock = error; },
    });
    const temp = file + '.' + randomUUID() + '.tmp';
    try {
        const data = await readFile(file, target, true);
        change(data);
        await fs.writeFile(temp, JSON.stringify(data, undefined, 2) + '\n', { flag: 'wx' });
        if (lostLock) throw lostLock;
        await fs.rename(temp, file);
    } finally {
        try {
            await fs.rm(temp, { force: true });
        } finally {
            await release();
        }
    }
}

/* eslint-enable security/detect-non-literal-fs-filename */

// The viewer is an internal view ID and patch fields come from the typed, validated state.
/* eslint-disable security/detect-object-injection */
function mergeBranches(item: StoredEntry, branch: BranchState, at: number, confirmedFilter: boolean): void {
    const current = item.state.branches?.filter;
    const next = branch.filter;
    const sameFilter = current === next || current?.kind === 'text' && next?.kind === 'text' && current.text === next.text
        || current?.kind === 'field' && next?.kind === 'field' && current.label === next.label && current.value === next.value;
    if (at < (item.changed.filter ?? 0) || (!sameFilter && !confirmedFilter)) return;
    if (confirmedFilter) item.changed.filter = at;
    if (!sameFilter || at >= (item.changed.branches ?? 0)) {
        item.state.branches = branch;
        item.changed.branches = at;
    }
}

/** Merge just the fields changed by this user action, ordered by the time of the edit. */
export async function writeViewState(target: StateTarget, viewer: string, patch: ViewerState, at: number, seed: ViewerState = {}, confirmedFilter = false): Promise<void> {
    await modify(target, data => {
        if ((data.resets[viewer] ?? 0) >= at) return;
        let item = data.entries.find(row => row.viewer === viewer && row.processor === target.processor);
        if (!item) {
            item = { viewer, processor: target.processor, state: data.resets[viewer] === undefined ? { ...seed } : {}, changed: {} };
            data.entries.push(item);
        }
        const { branches, ...fields } = patch;
        if (branches) mergeBranches(item, branches, at, confirmedFilter);
        for (const [field, value] of Object.entries(fields)) {
            if ((item.changed[field] ?? 0) <= at) {
                Object.assign(item.state, { [field]: value });
                item.changed[field] = at;
            }
        }
    });
}

export async function resetViewFile(target: StateTarget, viewer: string, at: number): Promise<void> {
    await modify(target, data => {
        data.resets[viewer] = Math.max(at, data.resets[viewer] ?? 0);
        data.entries = data.entries.filter(item => {
            if (item.viewer !== viewer) return true;
            if (item.state.branches?.filter && (item.changed.filter ?? 0) <= at) delete item.changed.branches;
            const keep = Object.entries(item.changed).filter(([, time]) => time > at);
            item.changed = Object.fromEntries(keep);
            item.state = Object.fromEntries(Object.entries(item.state).filter(([field]) => Object.hasOwn(item.changed, field)));
            return keep.length > 0;
        });
    });
}
