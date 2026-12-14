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

/**
 * Unit test for ScvdGuiTree basic storage behavior.
 */

import { ComponentViewerTreeDataProvider } from '../../../component-viewer-tree-view';
import { ScvdGuiTree, ScvdRowIdentity } from '../../../scvd-gui-tree';

describe('ScvdGuiTree', () => {
    it('assigns legacy IDs only to the immediate children of the instance root', () => {
        const root = new ScvdGuiTree(undefined);
        root.setId('file');
        const child = root.createChild('L1:Test');
        const grand = child.createChild();

        expect(root.children).toEqual([child]);
        expect(child.children).toEqual([grand]);
        expect(child.getGuiId()).toBe('file/L1:Test');
        expect(grand.getGuiId()).toBeUndefined();
    });

    it('pins the numbered label path across pruning, reordering and hash collisions', () => {
        const provider = new ComponentViewerTreeDataProvider();
        const registry = new ScvdRowIdentity(() => 'same-hash');
        const build = (labels: string[]) => {
            const internal = new ScvdGuiTree(undefined);
            internal.setId('session/file');
            const root = internal.createChild('L1:StatementOut');
            root.setGuiName('Output');
            const pruned = root.createChild();
            pruned.setGuiName('DMA');
            root.removeChild(pruned);
            for (const label of labels) {
                const row = root.createChild();
                row.setGuiName(label);
                row.createChild().setGuiName('Enable');
            }
            registry.assign(internal.children, 'file');
            expect(root.getGuiId()).toBe('session/file/L1:StatementOut');
            return root;
        };
        const before = build(['DMA', 'DMA', 'DMA_1', 'Timer', 'D/M']);
        provider.setRoots([before]);
        provider.togglePin(before.children[1].children[0]);
        const after = build(['Timer', 'D/M', 'DMA', 'DMA', 'DMA_1']);
        provider.setRoots([after]);
        expect(new Set(after.children.map(row => row.getGuiId())).size).toBe(5);
        expect(after.children[3].children[0].getGuiId()).toBe(before.children[1].children[0].getGuiId());
        expect(after.children[3].children[0].isPinned).toBe(true);
        expect(after.children[2].children[0].isPinned).toBeUndefined();
        expect(after.children[0].getGuiId()).toBe(before.children[3].getGuiId());
        const missing = build(['Timer']);
        provider.setRoots([missing]);
        expect(missing.children[0].children[0].isPinned).toBeUndefined();
    });

    it('retains the legacy occurrence of another output when the first detaches', () => {
        const root = new ScvdGuiTree(undefined);
        root.setId('file');
        const child = root.createChild('L1:Test');
        const sibling = root.createChild('L1:Test');

        root.removeChild(child);
        expect(root.children).toEqual([sibling]);
        expect(sibling.getGuiId()).toBe('file/L1:Test-1');
    });

    it('exposes GUI getters and setters', () => {
        const node = new ScvdGuiTree(undefined);
        node.setId('file');
        node.setGuiName('Name');
        node.setGuiValue('Value');

        expect(node.getGuiName()).toBe('Name');
        expect(node.getGuiValue()).toBe('Value');
        expect(node.getGuiId()).toBe('file');
        expect(node.getGuiChildren()).toEqual([]);
        expect(node.hasGuiChildren()).toBe(false);
    });
});
