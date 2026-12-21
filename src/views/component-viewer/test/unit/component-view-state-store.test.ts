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

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import type { BranchState } from '../../component-view-state';
import { readViewState, resetViewFile, StateTarget, targetDirectory, VIEW_STATE_FILENAME, writeViewState } from '../../component-view-state-store';

// Every filesystem path in these tests is rooted in the test's temporary directory.
/* eslint-disable security/detect-non-literal-fs-filename */
describe('project-local component view state', () => {
    let directory: string;
    let target: StateTarget;
    const viewer = 'componentViewer';

    beforeEach(async () => {
        directory = await fs.mkdtemp(path.join(os.tmpdir(), 'cmsis-view-state-'));
        target = { solution: path.join(directory, 'Demo.csolution.yml'), target: 'Board', processor: 'Core0' };
        await fs.writeFile(target.solution, '');
    });

    afterEach(async () => {
        await fs.rm(directory, { recursive: true, force: true });
    });

    it('merges concurrent entries and orders conflicting fields by the original edit time', async () => {
        expect(await readViewState(target, viewer)).toBeUndefined();
        expect(await fs.readdir(directory)).toEqual(['Demo.csolution.yml']);
        const other = { ...target, processor: 'Core1' };
        await Promise.all([
            writeViewState(target, viewer, { selected: 'new' }, 5),
            writeViewState(target, viewer, { selected: 'old', periodic: false }, 2),
            writeViewState(other, viewer, { pins: ['irq'] }, 3),
            writeViewState(target, 'corePeripherals', { scrollTop: 140 }, 4),
        ]);
        expect(await readViewState(target, viewer)).toEqual({ selected: 'new', periodic: false });
        expect(await readViewState(other, viewer)).toEqual({ pins: ['irq'] });
        expect(await readViewState(target, 'corePeripherals')).toEqual({ scrollTop: 140 });
        expect(await fs.readdir(targetDirectory(target))).toEqual([VIEW_STATE_FILENAME]);
    });

    it('keeps branch-only edits on their own query when sessions use different filters', async () => {
        const original: BranchState = { expanded: [], pinsOnly: [], closed: [], showAll: [], suppressAutoExpand: false };
        const filtered: BranchState = { ...original, filter: { kind: 'text', text: 'DMA' } };
        await writeViewState(target, viewer, { branches: original }, 1, {}, true);
        await writeViewState(target, viewer, { branches: { ...original, expanded: ['old row'] } }, 4);
        await writeViewState(target, viewer, { branches: filtered }, 3, {}, true);
        await writeViewState(target, viewer, { branches: original }, 5);
        expect((await readViewState(target, viewer))?.branches).toEqual(filtered);
    });

    it('coordinates independent extension-host processes writing to the same target', async () => {
        const writer = `const [modulePath, solution, processor] = process.argv.slice(1);
            require(modulePath).writeViewState({ solution, target: 'Board', processor }, 'componentViewer',
                { selected: processor }, 5).catch(error => { console.error(error); process.exitCode = 1; });`;
        const modulePath = require.resolve('../../component-view-state-store');
        await Promise.all(['Core0', 'Core1'].map(processor => promisify(execFile)(process.execPath,
            ['--require', 'tsx/cjs', '-e', writer, modulePath, target.solution, processor])));
        for (const processor of ['Core0', 'Core1']) {
            expect(await readViewState({ ...target, processor }, viewer)).toEqual({ selected: processor });
        }
    });

    it('preserves a reset against delayed saves and stale seeds while retaining subsequent edits', async () => {
        const seed = { periodic: false, pins: ['from legacy'] };
        await writeViewState(target, viewer, { selected: 'earlier' }, 2, seed);
        await writeViewState(target, viewer, { scrollTop: 12 }, 8);
        await resetViewFile(target, viewer, 5);
        await writeViewState(target, viewer, { selected: 'delayed' }, 4, seed);
        expect(await readViewState(target, viewer)).toEqual({ scrollTop: 12 });
        await resetViewFile(target, viewer, 10);
        await writeViewState(target, viewer, { selected: null }, 11, seed);
        expect(await readViewState(target, viewer)).toEqual({ selected: null });
    });

    it('isolates equally named solutions and refuses an unsafe or unwritable destination', async () => {
        const otherDir = path.join(directory, 'other');
        await fs.mkdir(otherDir);
        const other = { ...target, solution: path.join(otherDir, 'Demo.csolution.yml') };
        await fs.writeFile(other.solution, '');
        await writeViewState(other, viewer, { periodic: false }, 1);
        await fs.symlink(path.join(otherDir, '.cmsis'), path.join(directory, '.cmsis'), process.platform === 'win32' ? 'junction' : 'dir');
        await expect(writeViewState(target, viewer, { periodic: true }, 2)).rejects.toThrow();
        expect(await readViewState(other, viewer)).toEqual({ periodic: false });
        if (process.platform !== 'win32' && process.getuid?.() !== 0) {
            await fs.chmod(targetDirectory(other), 0o555);
            try {
                await expect(writeViewState(other, viewer, { periodic: true }, 3)).rejects.toThrow();
            } finally {
                await fs.chmod(targetDirectory(other), 0o755);
            }
        }
        expect(() => targetDirectory({ ...target, target: '../outside' })).toThrow();
    });

    it('leaves incompatible data and colliding directory owners untouched', async () => {
        await writeViewState(target, viewer, { periodic: true }, 1);
        const file = path.join(targetDirectory(target), VIEW_STATE_FILENAME);
        for (const contents of ['{', '{"version":99}', '{"version":1,"solution":"Other"}']) {
            await fs.writeFile(file, contents);
            await expect(writeViewState(target, viewer, { periodic: false }, 2)).rejects.toThrow();
            expect(await fs.readFile(file, 'utf8')).toBe(contents);
        }
    });
});
