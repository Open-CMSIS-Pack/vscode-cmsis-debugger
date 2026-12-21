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

import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import * as vscode from 'vscode';
import type { GDBTargetDebugSession } from '../../debug-session';
import { extractPname } from '../../utils';
import { componentViewerLogger } from '../../logger';
import { readViewState, StateTarget, targetDirectory, VIEW_STATE_FILENAME } from './component-view-state-store';

export async function resolveStateTarget(session: GDBTargetDebugSession): Promise<StateTarget | undefined> {
    const reader = await session.getCbuildRun();
    const run = reader?.getContents();
    const solution = reader?.getSolutionFilePath();
    if (!solution || typeof run?.['target-type'] !== 'string') return undefined;
    const topology = run['debug-topology']?.processors;
    const declarations = topology?.length ? topology : run['system-resources']?.processors;
    if (!declarations?.length) return undefined;
    const names = declarations.flatMap(p => typeof p.pname === 'string' && p.pname ? [p.pname] : []);
    if (names.length !== new Set(names).size || declarations.length > 1 && names.length !== declarations.length) return undefined;
    const processor = declarations.length === 1 ? names[0] ?? '' : extractPname(session.session.name, names);
    if (processor === undefined) return undefined;
    return { solution, target: run['target-type'], processor };
}

/** Discover previously saved targets even when their debug sessions are closed. */
export async function workspaceStateTargets(): Promise<StateTarget[]> {
    const files = await vscode.workspace.findFiles('**/.cmsis/*/' + VIEW_STATE_FILENAME, null);
    const targets: StateTarget[] = [];
    for (const uri of files) {
        if (uri.scheme !== 'file') continue;
        const folder = path.dirname(uri.fsPath);
        const project = path.dirname(path.dirname(folder));
        // VS Code supplied a local workspace file. Verify its owner through the normal state reader.
        // eslint-disable-next-line security/detect-non-literal-fs-filename
        const owners = await fs.readdir(project).catch(() => []);
        for (const name of owners) {
            if (!/\.csolution\.ya?ml$/i.test(name)) continue;
            const prefix = name.replace(/\.csolution\.ya?ml$/i, '') + '+';
            if (!path.basename(folder).startsWith(prefix)) continue;
            const target = { solution: path.join(project, name), target: path.basename(folder).slice(prefix.length), processor: '' };
            try {
                if (targetDirectory(target) !== folder) continue;
                await readViewState(target, 'componentViewer');
                targets.push(target);
            } catch (error) {
                componentViewerLogger.warn(`Skipping project view state ${uri.fsPath}: ${error}`);
            }
        }
    }
    return targets;
}
