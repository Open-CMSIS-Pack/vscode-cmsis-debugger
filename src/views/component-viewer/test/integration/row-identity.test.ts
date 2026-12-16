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

import * as vscode from 'vscode';
import { debugSessionFactory } from '../../../../__test__/vscode.factory';
import { GDBTargetDebugSession, GDBTargetDebugTracker } from '../../../../debug-session';
import { ComponentViewerInstance } from '../../component-viewer-instance';
import { ComponentViewerTreeDataProvider } from '../../component-viewer-tree-view';

describe('evaluated SCVD row identity', () => {
    it('restores numbered paths through loop reordering, filtering, restart and removal', async () => {
        const file = vscode.Uri.file('/project/test.scvd');
        const provider = new ComponentViewerTreeDataProvider();
        const tracker = new GDBTargetDebugTracker();
        const render = async (id: string, start: number, reverse: boolean) => {
            const xml = `<component_viewer><component name="Example" version="1"/>
              <objects><object name="Interrupts"><var name="i" type="uint32_t" value="0"/><out name="NVIC">
                <list name="i" start="${start}" limit="2"><item>
                  <print cond="i==${reverse ? 1 : 0}" property="DMA" value="En 1"/>
                  <print cond="i==${reverse ? 0 : 1}" property="Timer" value="En 1"/>
                  <item property="Enable" value="1"/>
                </item></list>
                <item cond="0" property="Duplicate" value="absent"/>
                <item property="Duplicate" value="first"/><item property="Duplicate" value="second"/>
              </out><out name="Second"><item property="DMA" value="other"/></out></object></objects>
            </component_viewer>`;
            jest.spyOn(vscode.workspace.fs, 'readFile').mockResolvedValueOnce(Buffer.from(xml));
            const session = new GDBTargetDebugSession(debugSessionFactory({ type: 'gdbtarget', request: 'launch', name: id }, id));
            const instance = new ComponentViewerInstance();
            await instance.readModel(file, session, tracker);
            await instance.update();
            const roots = instance.getGuiTree() ?? [];
            expect(roots.map(row => row.getGuiId())).toEqual([
                instance.getInstanceKey() + '/L2:StatementOut', instance.getInstanceKey() + '/L10:StatementOut',
            ]);
            provider.setRoots(roots);
            return roots[0];
        };
        try {
            const first = await render('A', 0, false);
            expect(first.children.map(row => row.getGuiName())).toEqual(['DMA', 'Timer', 'Duplicate', 'Duplicate']);
            const [dma, timer, , duplicate] = first.children;
            provider.togglePin(dma);
            provider.togglePin(duplicate);
            provider.toggleById(dma.getGuiId()!);
            provider.setFilter({ kind: 'text', text: 'En 1' });
            provider.toggleById(dma.getGuiId()!);
            expect(provider.isExpanded(dma)).toBe(true);
            provider.toggleById(dma.getGuiId()!);
            const undo = provider.captureFilterState();
            provider.setFilter({ kind: 'text', text: 'Timer' });
            const reordered = await render('A', 0, true);
            expect(reordered.children[0].getGuiId()).toBe(timer.getGuiId());
            expect(reordered.children[1].getGuiId()).toBe(dma.getGuiId());
            undo();
            expect(provider.isExpanded(reordered.children[1])).toBe(false);
            expect(provider.pinnedKeys()).toEqual([dma.stateKey, duplicate.stateKey]);
            const state = { branches: provider.branchState(), pins: provider.pinnedKeys() };
            const restarted = await render('B', 0, true);
            provider.restoreState(state);
            expect(restarted.children[1].isPinned).toBe(true);
            expect(restarted.children[2].isPinned).toBe(false);
            expect(restarted.children[3].isPinned).toBe(true);
            provider.setFilter(undefined);
            expect(provider.isExpanded(restarted.children[1])).toBe(true);
            expect(provider.isExpanded(restarted.children[0])).toBe(false);
            provider.setFilter({ kind: 'text', text: 'DMA' });
            provider.expandAllElements();
            expect(provider.getChildren(restarted)).not.toContain(restarted.children[0]);
            provider.toggleById(restarted.getGuiId()!);
            expect(provider.isExpanded(restarted.children[0])).toBe(true);
            expect(provider.getChildren(restarted.children[0]).map(row => row.getGuiName())).toEqual(['Enable']);
            const partial = await render('B', 1, false);
            expect(partial.children[0].getGuiName()).toBe('Timer');
            expect(partial.children[0].isPinned).toBeUndefined();
        } finally {
            jest.restoreAllMocks();
        }
    });
});
