/**
 * Copyright 2025-2026 Arm Limited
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

import { getFilterSuggestions, matchesFilter } from '../../component-viewer-filter';
import { ScvdGuiTree } from '../../scvd-gui-tree';

function addRow(parent: ScvdGuiTree, label: string, value: string): ScvdGuiTree {
    const row = parent.createChild(label);
    row.setGuiName(label);
    row.setGuiValue(value);
    return row;
}

describe('Component Viewer filters', () => {
    it('sorts the clicked IRQ values and its child suggestions alphabetically in separate groups', () => {
        const irq = addRow(new ScvdGuiTree(undefined), 'IRQ 12', 'En 1, Pend 0, Act 0, Prio 240');
        addRow(irq, 'Priority', '240');
        addRow(irq, 'Enable', '1');
        const status = addRow(irq, 'Status', 'En 1, Ack 1');
        addRow(status, 'Priority', '240');
        addRow(irq, 'Status', 'en 1, Ack 1');

        const groups = getFilterSuggestions(irq);
        expect(groups.map(group => group.label)).toEqual(['Selected Row Values', 'Children']);
        expect(groups.map(group => group.items.map(({ filter }) => filter))).toEqual([
            [
                { kind: 'text', text: 'Act 0' },
                { kind: 'text', text: 'En 1' },
                { kind: 'text', text: 'Pend 0' },
                { kind: 'text', text: 'Prio 240' },
            ],
            [
                { kind: 'text', text: 'Ack 1' },
                { kind: 'field', label: 'Enable', value: '1' },
                { kind: 'field', label: 'Priority', value: '240' },
            ],
        ]);
    });

    it('suggests the full value of a clicked leaf with descriptive commas', () => {
        const value = 'First step, wait until the target is ready';
        const leaf = addRow(new ScvdGuiTree(undefined), 'Description', value);

        const groups = getFilterSuggestions(leaf);
        expect(groups.map(group => group.label)).toEqual(['Selected Row Values']);
        expect(groups[0].items.map(({ filter }) => filter)).toEqual([{ kind: 'text', text: value }]);
    });

    it('suggests status entries and exact fields from the selected branch', () => {
        const branch = new ScvdGuiTree(undefined);
        const first = addRow(branch, 'First', 'En 1, Pend 0, Act 0, Prio 240');
        addRow(first, 'Enable', '1');
        addRow(first, 'Status', 'Mode = A');
        const second = addRow(branch, 'Second', 'En 1, Pend 1, Act 0, Prio 240');
        addRow(second, 'Enable', '1');
        addRow(branch, 'Description', 'First step, wait until the target is ready');

        const groups = getFilterSuggestions(branch);
        expect(groups.map(group => group.label)).toEqual(['Children']);
        const suggestions = groups[0].items.map(({ filter }) => filter);

        expect(suggestions).toEqual(expect.arrayContaining([
            { kind: 'text', text: 'En 1' },
            { kind: 'field', label: 'Enable', value: '1' },
            { kind: 'field', label: 'Status', value: 'Mode = A' },
            { kind: 'field', label: 'Description', value: 'First step, wait until the target is ready' },
        ]));
        expect(suggestions.filter(filter => filter.kind === 'text' && filter.text === 'En 1')).toHaveLength(1);
        expect(suggestions.filter(filter => filter.kind === 'text' && filter.text === 'First step')).toHaveLength(0);
    });

    it('keeps selected-row values and caps the sorted distinct suggestions from child summaries', () => {
        const row = addRow(new ScvdGuiTree(undefined), 'IRQ', 'C 0, A 0, B 0');
        addRow(row, 'Status', 'Z 1, Y 1, X 1, X 1');
        const [own, children] = getFilterSuggestions(row, 2);
        expect(own.items.map(item => item.label)).toEqual(['A 0', 'B 0', 'C 0']);
        expect(children.items.map(item => item.label)).toEqual(['X 1', 'Y 1']);
        expect(children.hasMoreChildren).toBe(true);
        expect(getFilterSuggestions(row, 3)[1].hasMoreChildren).toBeUndefined();
    });

    it('reads later child rows and detail fields only for the full list', () => {
        const row = new ScvdGuiTree(undefined);
        const irq = addRow(row, 'IRQ', '');
        addRow(irq, 'Enable', '1');
        const lateDetail = addRow(irq, 'Priority', '240');
        const lateChild = addRow(row, 'Other', '2');
        const readDetail = jest.spyOn(lateDetail, 'getGuiValue');
        const readChild = jest.spyOn(lateChild, 'getGuiValue');

        const [preview] = getFilterSuggestions(row, 1);
        expect(preview.items.map(item => item.label)).toEqual(['Enable = 1']);
        expect(preview.hasMoreChildren).toBe(true);
        expect(readChild).not.toHaveBeenCalled();
        expect(readDetail).not.toHaveBeenCalled();
        const [full] = getFilterSuggestions(row);
        expect(full.items.map(item => item.label)).toEqual(['Enable = 1', 'Other = 2', 'Priority = 240']);
        expect(full.hasMoreChildren).toBeUndefined();
    });

    it('offers the full list when only a later child has a value', () => {
        const row = new ScvdGuiTree(undefined);
        addRow(row, 'First', '');
        addRow(row, 'Last', '1');
        expect(getFilterSuggestions(row, 1)).toEqual([{ label: 'Children', items: [], hasMoreChildren: true }]);
    });

    it('matches exact label and value on the same row, including empty values', () => {
        const branch = new ScvdGuiTree(undefined);
        const enable = addRow(branch, 'Enable', '0');
        const pending = addRow(branch, 'Pending', '1');
        const priority = addRow(branch, 'Priority', '20');
        const status = addRow(branch, 'Status', 'Mode = A');
        const empty = addRow(branch, 'Status', '');

        const enableFilter = { kind: 'field', label: 'Enable', value: '1' } as const;

        expect(matchesFilter(enable, enableFilter)).toBe(false);
        expect(matchesFilter(pending, enableFilter)).toBe(false);
        expect(matchesFilter(priority, { kind: 'field', label: 'Priority', value: '2' })).toBe(false);
        expect(matchesFilter(status, { kind: 'field', label: 'status', value: 'mode = a' })).toBe(true);
        expect(matchesFilter(empty, { kind: 'field', label: 'Status', value: '' })).toBe(true);
    });
});
