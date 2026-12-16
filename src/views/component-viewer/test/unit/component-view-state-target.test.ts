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

import * as path from 'node:path';
import * as vscode from 'vscode';
import { debugSessionFactory } from '../../../../__test__/vscode.factory';
import { GDBTargetDebugSession } from '../../../../debug-session';
import { resolveStateTarget } from '../../component-view-state-target';

describe('CMSIS component view state target', () => {
    const directory = path.resolve('project');
    const resolve = async (name: string, processors: object[], build: string) => {
        const run = { 'cbuild-run': { solution: '../App.csolution.yml', 'target-type': 'Board',
            'target-set': build, 'debug-topology': { processors } } };
        const session = new GDBTargetDebugSession(debugSessionFactory({ type: 'gdbtarget', request: 'launch', name }));
        const reader = jest.spyOn(vscode.workspace.fs, 'readFile').mockImplementation(async uri => {
            if (uri.fsPath.endsWith('.cbuild-run.yml')) return Buffer.from(JSON.stringify(run));
            throw Error('No other project files');
        });
        try {
            await session.parseCbuildRun(path.join(directory, 'runs', build + '-custom.cbuild-run.yml'));
            return await resolveStateTarget(session);
        } finally {
            reader.mockRestore();
        }
    };

    it('uses the declared solution, target and processor across build sets and launch names', async () => {
        const expected = { solution: path.join(directory, 'App.csolution.yml'), target: 'Board', processor: 'Core1' };
        const cores = [{ pname: 'Core0' }, { pname: 'Core1' }];
        expect(await resolve('Core1 Attach', cores, 'Debug')).toEqual(expected);
        expect(await resolve('Core1 Other', cores, 'Release')).toEqual(expected);
        expect(await resolve('Renamed', [{}], 'Debug')).toEqual({ ...expected, processor: '' });
        expect(await resolve('Renamed', [{ pname: 'Core0' }], 'Debug')).toEqual({ ...expected, processor: 'Core0' });
    });

    it('falls back to memory for a missing or ambiguous processor', async () => {
        for (const cores of [[], [{}, {}], [{ pname: 'Core0' }, {}],
            [{ pname: 'Core0' }, { pname: 'Core0' }], [{ pname: 'Core0' }, { pname: 'Core1' }]]) {
            expect(await resolve('Unknown Attach', cores, 'Debug')).toBeUndefined();
        }
    });
});
