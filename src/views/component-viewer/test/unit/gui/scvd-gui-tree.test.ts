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

import { ScvdGuiTree } from '../../../scvd-gui-tree';

describe('ScvdGuiTree', () => {
    it('adds children and links parents', () => {
        const root = new ScvdGuiTree(undefined);
        root.setId('file');
        const child = root.createChild('child', 'L1:Test');
        const grand = child.createChild('grand', 'L2:Test');

        expect(root.children).toEqual([child]);
        expect(child.parent).toBe(root);
        expect(child.children).toEqual([grand]);
        expect(grand.parent).toBe(child);
        expect(child.getGuiId()).toBe('file/L1:Test');
        expect(grand.getGuiId()).toBe('file/L1:Test/L2:Test');
    });

    it('uses key when no id segment base is provided', () => {
        const root = new ScvdGuiTree(undefined);
        root.setId('file');

        const child = root.createChild('child');

        expect(child.getGuiId()).toBe('file/child');
    });

    it('restores a pin by source and label when rows reorder and values change', () => {
        const root = new ScvdGuiTree(undefined);
        const a = root.createChild('A', 'L1:Test');
        a.setGuiName('A');
        const b = root.createChild('B', 'L1:Test');
        b.setGuiName('B');
        const detail = b.createChild('Enable', 'L2:Test');
        detail.setGuiName('Enable');
        detail.setGuiValue('1');
        detail.isPinned = true;
        const previous = root.children;

        root.clear();
        const newB = root.createChild('B', 'L1:Test');
        newB.setGuiName('B');
        const newDetail = newB.createChild('Enable', 'L2:Test');
        newDetail.setGuiName('Enable');
        newDetail.setGuiValue('0');
        const newA = root.createChild('A', 'L1:Test');
        newA.setGuiName('A');
        const otherDetail = newA.createChild('Enable', 'L2:Test');
        otherDetail.setGuiName('Enable');

        ScvdGuiTree.restorePins(previous, root.children);

        expect(newDetail.isPinned).toBe(true);
        expect(newDetail.getGuiId()).not.toBe(detail.getGuiId());
        expect(otherDetail.isPinned).toBeUndefined();
    });

    it('drops pins when a replacement is ambiguous or has a different label', () => {
        const root = new ScvdGuiTree(undefined);
        const pinned = root.createChild('A', 'L1:Test');
        pinned.setGuiName('A');
        pinned.isPinned = true;

        root.clear();
        const replacement = root.createChild('B', 'L1:Test');
        replacement.setGuiName('B');
        ScvdGuiTree.restorePins([pinned], root.children);
        expect(replacement.isPinned).toBeUndefined();

        root.clear();
        for (let index = 0; index < 2; index++) {
            root.createChild('A', 'L1:Test').setGuiName('A');
        }
        ScvdGuiTree.restorePins([pinned], root.children);
        expect(root.children.every(child => child.isPinned === undefined)).toBe(true);
    });

    it('detaches and clears children', () => {
        const root = new ScvdGuiTree(undefined);
        root.setId('file');
        const child = root.createChild('child', 'L1:Test');
        const sibling = root.createChild('sibling', 'L1:Test');

        child.detach();
        expect(root.children).toEqual([sibling]);
        expect(child.parent).toBeUndefined();
        expect(sibling.getGuiId()).toBe('file/L1:Test-1');

        root.clear();
        expect(root.children).toEqual([]);
        const reset = root.createChild('child', 'L1:Test');
        expect(reset.getGuiId()).toBe('file/L1:Test');
    });

    it('exposes GUI getters and setters', () => {
        const node = new ScvdGuiTree(undefined);
        node.setId('file');
        node.setGuiName('Name');
        node.setGuiValue('Value');
        node.setGuiLineInfo('Line');
        node.isPrint = true;

        expect(node.getGuiName()).toBe('Name');
        expect(node.getGuiValue()).toBe('Value');
        expect(node.getGuiId()).toBe('file');
        expect(node.getGuiEntry()).toEqual({ name: 'Name', value: 'Value' });
        expect(node.getGuiChildren()).toEqual([]);
        expect(node.getGuiConditionResult()).toBe(true);
        expect(node.getGuiLineInfo()).toBe('Line');
        expect(node.isPrint).toBe(true);
        expect(node.hasGuiChildren()).toBe(false);
    });

    it('handles root detach and private name setter', () => {
        const root = new ScvdGuiTree(undefined);
        root.detach();
        expect(root.parent).toBeUndefined();

        // Access the private setter to cover the assignment path.
        // @ts-expect-error testing private setter
        root.name = 'Hidden';
        expect(root.getGuiName()).toBe('Hidden');
    });
});
