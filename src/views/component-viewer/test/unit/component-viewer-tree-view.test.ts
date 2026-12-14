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
 * Unit test for ComponentViewerTreeDataProvider.
 */

import type { ScvdGuiInterface } from '../../model/scvd-gui-interface';

const mockFire = jest.fn();

jest.mock('vscode', () => {
    class EventEmitter {
        public fire = mockFire;
        public event = jest.fn();
    }

    return { EventEmitter };
});

jest.mock('../../../../logger', () => ({
    logger: {
        trace: jest.fn(),
        debug: jest.fn(),
        error: jest.fn(),
    },
    componentViewerLogger: {
        trace: jest.fn(),
        debug: jest.fn(),
        error: jest.fn(),
    },
}));

import { ComponentViewerTreeDataProvider } from '../../component-viewer-tree-view';

const makeGui = (options: Partial<ScvdGuiInterface>): ScvdGuiInterface => ({
    getGuiName: options.getGuiName ?? (() => 'Node'),
    getGuiValue: options.getGuiValue ?? (() => 'Value'),
    getGuiId: options.getGuiId ?? (() => 'id-1'),
    hasGuiChildren: options.hasGuiChildren ?? (() => false),
    getGuiChildren: options.getGuiChildren ?? (() => [] as ScvdGuiInterface[]),
    isRootInstance: options.isRootInstance ?? false,
    isLocked: options.isLocked ?? false,
});

describe('ComponentViewerTreeDataProvider', () => {
    let provider: ComponentViewerTreeDataProvider;
    beforeEach(() => {
        mockFire.mockClear();
        provider = new ComponentViewerTreeDataProvider();
    });

    it('returns root children when no element is provided', async () => {
        const root = makeGui({});
        provider.setRoots([root]);

        expect(provider.getChildren()).toEqual([root]);
        expect(mockFire).toHaveBeenCalledTimes(1);
    });

    it('defaults to empty roots when none are provided', async () => {
        provider.setRoots();

        expect(provider.getChildren()).toEqual([]);
        expect(mockFire).toHaveBeenCalledTimes(1);
    });

    it('returns element children in order', async () => {
        const childA = makeGui({});
        const childB = makeGui({});
        const parent = makeGui({
            getGuiChildren: () => [childA, childB],
        });

        expect(provider.getChildren(parent)).toEqual([childA, childB]);
    });

    it('returns empty children when element has none', async () => {
        const parent = makeGui({});

        expect(provider.getChildren(parent)).toEqual([]);
    });

    it('handles empty caches and no gui output', async () => {
        provider.setRoots([]);
        expect(mockFire).toHaveBeenCalledTimes(1);
        expect(provider.getChildren()).toEqual([]);

        provider.clear();
        expect(provider.getChildren()).toEqual([]);
    });

    it('clears models and refreshes', async () => {
        const root = makeGui({});
        provider.setRoots([root]);
        expect(mockFire).toHaveBeenCalledTimes(1);

        provider.clear();
        expect(mockFire).toHaveBeenCalledTimes(2);
        expect(provider.getChildren()).toEqual([]);
    });

    it('clears expand state on session end', () => {
        const root = makeGui({
            getGuiId: () => 'session1/root',
            hasGuiChildren: () => true,
        });
        provider.setRoots([root]);


        // Initially collapsed
        expect(provider.isExpanded(root)).toBe(false);

        // Send expand element
        provider.toggleById(root.getGuiId()!);
        expect(provider.isExpanded(root)).toBe(true);

        // End session, item should be removed from expanded state list and hence "show" as collapsed
        provider.onWillStopSession('session1');
        expect(provider.isExpanded(root)).toBe(false);
    });

    it('onWillStopSession keeps expanded state for other sessions', () => {
        const session1Root = makeGui({
            getGuiId: () => 'session1/root',
            hasGuiChildren: () => true,
        });
        const session2Root = makeGui({
            getGuiId: () => 'session2/root',
            hasGuiChildren: () => true,
        });
        provider.setRoots([session1Root, session2Root]);

        provider.toggleById(session1Root.getGuiId()!);
        provider.toggleById(session2Root.getGuiId()!);

        // End session1 — session2's expanded state must survive
        provider.onWillStopSession('session1');
        expect(provider.isExpanded(session1Root)).toBe(false);
        expect(provider.isExpanded(session2Root)).toBe(true);
    });

    it('drops live and saved expansion when a branch becomes a leaf', () => {
        const root = { ...makeGui({ getGuiId: () => 'session1/root', hasGuiChildren: () => true }), stateKey: 'root' };
        provider.setRoots([root]);
        provider.toggleById('session1/root');
        const branches = provider.branchState();
        expect(branches.expanded).toEqual(['root']);

        root.hasGuiChildren = () => false;
        provider.setRoots([root]);
        expect(provider.branchState().expanded).toEqual([]);
        provider.restoreState({ branches });
        expect(provider.branchState().expanded).toEqual([]);

        root.hasGuiChildren = () => true;
        provider.setRoots([root]);
        expect(provider.isExpanded(root)).toBe(false);
    });

    it('expandAllElements marks all collapsible elements as expanded in one refresh', () => {
        const grandchild = makeGui({
            getGuiId: () => 'grandchild',
            hasGuiChildren: () => false,
        });
        const child = makeGui({
            getGuiId: () => 'child',
            hasGuiChildren: () => true,
            getGuiChildren: () => [grandchild],
        });
        const root = makeGui({
            getGuiId: () => 'root',
            hasGuiChildren: () => true,
            getGuiChildren: () => [child],
        });
        provider.setRoots([root]);
        mockFire.mockClear();

        provider.expandAllElements();

        // Both collapsible nodes should now be expanded
        expect(provider.isExpanded(root)).toBe(true);
        expect(provider.isExpanded(child)).toBe(true);
        // Single refresh fired
        expect(mockFire).toHaveBeenCalledTimes(1);
    });

    it('expandAllElements is idempotent', () => {
        const child = makeGui({
            getGuiId: () => 'child',
            hasGuiChildren: () => false,
        });
        const root = makeGui({
            getGuiId: () => 'root',
            hasGuiChildren: () => true,
            getGuiChildren: () => [child],
        });
        provider.setRoots([root]);
        provider.toggleById(root.getGuiId()!);
        mockFire.mockClear();

        provider.expandAllElements();

        expect(provider.isExpanded(root)).toBe(true);
        // Still only one refresh
        expect(mockFire).toHaveBeenCalledTimes(1);
    });

    describe('filter', () => {
        it('isFilterActive returns false by default', () => {
            expect(provider.isFilterActive).toBe(false);
        });

        it('isFilterActive returns true after setFilter with a pattern', () => {
            provider.setFilter({ kind: 'text', text: 'test' });
            expect(provider.isFilterActive).toBe(true);
        });

        it('isFilterActive returns false after clearing the filter', () => {
            provider.setFilter({ kind: 'text', text: 'test' });
            provider.setFilter(undefined);
            expect(provider.isFilterActive).toBe(false);
        });

        it('isFilterActive returns false when setFilter is called with empty string', () => {
            provider.setFilter({ kind: 'text', text: 'test' });
            provider.setFilter({ kind: 'text', text: '' });
            expect(provider.isFilterActive).toBe(false);
        });

        it('shows all roots when no filter is active', () => {
            const node = makeGui({ getGuiName: () => 'Anything', getGuiId: () => 'n1' });
            provider.setRoots([node]);
            expect(provider.getChildren()).toEqual([node]);
        });

        it('filters root nodes by name', () => {
            const matchRoot = makeGui({ getGuiName: () => 'MatchingNode', getGuiId: () => 'r1' });
            const noMatchRoot = makeGui({ getGuiName: () => 'Other', getGuiId: () => 'r2' });
            provider.setRoots([matchRoot, noMatchRoot]);

            provider.setFilter({ kind: 'text', text: 'Matching' });
            expect(provider.getChildren()).toEqual([matchRoot]);
        });

        it('filters root nodes by value', () => {
            const matchRoot = makeGui({ getGuiName: () => 'A', getGuiValue: () => 'TargetValue', getGuiId: () => 'r1' });
            const noMatchRoot = makeGui({ getGuiName: () => 'B', getGuiValue: () => 'Nope', getGuiId: () => 'r2' });
            provider.setRoots([matchRoot, noMatchRoot]);

            provider.setFilter({ kind: 'text', text: 'Target' });
            expect(provider.getChildren()).toEqual([matchRoot]);
        });

        it('filter is case-insensitive', () => {
            const root = makeGui({ getGuiName: () => 'HelloWorld', getGuiId: () => 'r1' });
            provider.setRoots([root]);

            provider.setFilter({ kind: 'text', text: 'helloworld' });
            expect(provider.getChildren()).toEqual([root]);
        });

        it('matches plain substring across multiple roots', () => {
            const root1 = makeGui({ getGuiName: () => 'Thread_1', getGuiId: () => 'r1' });
            const root2 = makeGui({ getGuiName: () => 'Thread_2', getGuiId: () => 'r2' });
            const root3 = makeGui({ getGuiName: () => 'Mutex_1', getGuiId: () => 'r3' });
            provider.setRoots([root1, root2, root3]);

            provider.setFilter({ kind: 'text', text: 'Thread_' });
            expect(provider.getChildren()).toEqual([root1, root2]);
        });

        it('matches special characters as literal substrings', () => {
            const root = makeGui({ getGuiName: () => 'some[value', getGuiId: () => 'r1' });
            const other = makeGui({ getGuiName: () => 'other', getGuiId: () => 'r2' });
            provider.setRoots([root, other]);

            provider.setFilter({ kind: 'text', text: 'some[value' });
            expect(provider.getChildren()).toEqual([root]);
        });

        it.each(['EN 1', 'pend 0', 'ACT 0', 'prio 240'])('matches the contiguous status text %s within one cell', query => {
            const enabled = makeGui({ getGuiId: () => 'irq1', getGuiValue: () => 'En 1, Pend 0, Act 0, Prio 240' });
            const active = makeGui({ getGuiName: () => 'Active', getGuiValue: () => '1' });
            const disabled = makeGui({
                getGuiId: () => 'irq2',
                getGuiValue: () => 'En 0, Pend 1, Act 1, Prio 0',
                hasGuiChildren: () => true,
                getGuiChildren: () => [active],
            });
            provider.setRoots([enabled, disabled]);

            provider.setFilter({ kind: 'text', text: query });
            expect(provider.getChildren()).toEqual([enabled]);
        });

        it('treats spaces as literal characters in a name substring', () => {
            const root = makeGui({ getGuiName: () => 'External Interrupt', getGuiId: () => 'r1' });
            provider.setRoots([root]);

            provider.setFilter({ kind: 'text', text: 'nal int' });
            expect(provider.getChildren()).toEqual([root]);
            provider.setFilter({ kind: 'text', text: 'nal  int' });
            expect(provider.getChildren()).toEqual([]);
            provider.setFilter({ kind: 'text', text: 'ext int' });
            expect(provider.getChildren()).toEqual([]);
        });

        it('matches enabled: yes literally on SCVD rows that display it', () => {
            const enabled = makeGui({ getGuiValue: () => 'enabled: yes, pending: no' });
            const pending = makeGui({ getGuiValue: () => 'enabled: no, pending: yes' });
            provider.setRoots([enabled, pending]);

            provider.setFilter({ kind: 'text', text: 'enabled: yes' });
            expect(provider.getChildren()).toEqual([enabled]);
        });

        it('shows parent if a child matches', () => {
            const child = makeGui({ getGuiName: () => 'MatchChild', getGuiId: () => 'c1' });
            const parent = makeGui({
                getGuiName: () => 'Parent',
                getGuiId: () => 'p1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [child],
            });
            const noMatchRoot = makeGui({ getGuiName: () => 'Unrelated', getGuiId: () => 'r2' });
            provider.setRoots([parent, noMatchRoot]);

            provider.setFilter({ kind: 'text', text: 'MatchChild' });
            // Parent should be included because it has a matching descendant
            expect(provider.getChildren()).toEqual([parent]);
        });

        it('filters children of a node when filter is active', () => {
            const matchChild = makeGui({ getGuiName: () => 'MatchChild', getGuiId: () => 'c1' });
            const otherChild = makeGui({ getGuiName: () => 'OtherChild', getGuiId: () => 'c2' });
            const parent = makeGui({
                getGuiName: () => 'Parent',
                getGuiId: () => 'p1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [matchChild, otherChild],
            });
            provider.setRoots([parent]);

            provider.setFilter({ kind: 'text', text: 'MatchChild' });
            // getChildren for parent should only return matching children
            expect(provider.getChildren(parent)).toEqual([matchChild]);
        });

        it('reveals every direct child when the user opens a matching row', () => {
            const matchChild = makeGui({ getGuiName: () => 'MatchChild', getGuiId: () => 'c1' });
            const otherChild = makeGui({ getGuiName: () => 'OtherChild', getGuiId: () => 'c2' });
            const parent = makeGui({
                getGuiName: () => 'Parent',
                getGuiId: () => 'p1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [matchChild, otherChild],
            });
            provider.setRoots([parent]);

            provider.setFilter({ kind: 'text', text: 'Parent' });
            expect(provider.getChildren()).toEqual([parent]);
            expect(provider.isExpanded(parent)).toBe(false);
            provider.toggleById('p1');
            expect(provider.getChildren(parent)).toEqual([matchChild, otherChild]);
        });

        it('filters children even when ancestor matches the filter', () => {
            const grandchild = makeGui({ getGuiName: () => 'Grandchild', getGuiId: () => 'g1' });
            const child = makeGui({
                getGuiName: () => 'Child',
                getGuiId: () => 'c1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [grandchild],
            });
            const parent = makeGui({
                getGuiName: () => 'Parent',
                getGuiId: () => 'p1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [child],
            });
            provider.setRoots([parent]);

            // 'Parent' matches; child and grandchild do not
            provider.setFilter({ kind: 'text', text: 'Parent' });
            // Parent is visible
            expect(provider.getChildren()).toEqual([parent]);
            // Children are filtered: child doesn't match 'Parent'
            expect(provider.getChildren(parent)).toEqual([]);
        });

        it('still filters children when only a descendant (not the node itself) matches', () => {
            const matchChild = makeGui({ getGuiName: () => 'MatchChild', getGuiId: () => 'c1' });
            const otherChild = makeGui({ getGuiName: () => 'OtherChild', getGuiId: () => 'c2' });
            const parent = makeGui({
                getGuiName: () => 'Parent',
                getGuiId: () => 'p1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [matchChild, otherChild],
            });
            provider.setRoots([parent]);

            // 'Parent' does NOT match; 'MatchChild' does → parent's children still filtered
            provider.setFilter({ kind: 'text', text: 'MatchChild' });
            expect(provider.getChildren(parent)).toEqual([matchChild]);
        });

        it('shows deeply nested matching node with full ancestor path', () => {
            const deepChild = makeGui({ getGuiName: () => 'DeepMatch', getGuiId: () => 'd1' });
            const midChild = makeGui({
                getGuiName: () => 'MidLevel',
                getGuiId: () => 'm1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [deepChild],
            });
            const root = makeGui({
                getGuiName: () => 'Root',
                getGuiId: () => 'r1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [midChild],
            });
            const unrelated = makeGui({ getGuiName: () => 'Unrelated', getGuiId: () => 'r2' });
            provider.setRoots([root, unrelated]);

            provider.setFilter({ kind: 'text', text: 'DeepMatch' });
            expect(provider.getChildren()).toEqual([root]);
            expect(provider.getChildren(root)).toEqual([midChild]);
            expect(provider.getChildren(midChild)).toEqual([deepChild]);
        });

        it('returns all nodes when filter is cleared', () => {
            const root1 = makeGui({ getGuiName: () => 'Xylophone', getGuiValue: () => 'xval', getGuiId: () => 'r1' });
            const root2 = makeGui({ getGuiName: () => 'Banana', getGuiValue: () => 'bval', getGuiId: () => 'r2' });
            provider.setRoots([root1, root2]);

            provider.setFilter({ kind: 'text', text: 'Xylophone' });
            expect(provider.getChildren()).toEqual([root1]);

            provider.setFilter(undefined);
            expect(provider.getChildren()).toEqual([root1, root2]);
        });

        it('calls refresh when setting filter', () => {
            provider.setFilter({ kind: 'text', text: 'test' });
            // setRoots was not called, so the only fire is from setFilter
            expect(mockFire).toHaveBeenCalledTimes(1);
        });

        it('calls refresh when clearing filter', () => {
            provider.setFilter({ kind: 'text', text: 'test' });
            mockFire.mockClear();
            provider.setFilter(undefined);
            expect(mockFire).toHaveBeenCalledTimes(1);
        });

        it('auto-expands ancestor when filter matches a descendant', () => {
            const child = makeGui({ getGuiName: () => 'MatchChild', getGuiId: () => 'c1' });
            const parent = makeGui({
                getGuiName: () => 'Parent',
                getGuiId: () => 'p1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [child],
            });
            provider.setRoots([parent]);

            // Without filter, parent is collapsed
            expect(provider.isExpanded(parent)).toBe(false);

            // With filter matching the child, parent auto-expands to reveal match
            provider.setFilter({ kind: 'text', text: 'MatchChild' });
            expect(provider.isExpanded(parent)).toBe(true);

            // Clear filter, parent goes back to collapsed
            provider.setFilter(undefined);
            expect(provider.isExpanded(parent)).toBe(false);
        });

        it('auto-expands ancestor chain but keeps matched leaf collapsed', () => {
            const leaf = makeGui({ getGuiName: () => 'DeepTarget', getGuiId: () => 'l1' });
            const mid = makeGui({
                getGuiName: () => 'Mid',
                getGuiId: () => 'm1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [leaf],
            });
            const root = makeGui({
                getGuiName: () => 'Root',
                getGuiId: () => 'r1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [mid],
            });
            provider.setRoots([root]);

            provider.setFilter({ kind: 'text', text: 'DeepTarget' });
            // Ancestors are auto-expanded to reveal the match
            expect(provider.isExpanded(root)).toBe(true);
            expect(provider.isExpanded(mid)).toBe(true);
        });

        it('collapseAllElements collapses auto-expanded filter results', () => {
            const matchLeaf = makeGui({ getGuiName: () => 'Enable IRQ', getGuiId: () => 'leaf1' });
            const otherLeaf = makeGui({ getGuiName: () => 'Status Register', getGuiId: () => 'leaf2' });
            const parent = makeGui({
                getGuiName: () => 'Interrupt Controller',
                getGuiId: () => 'parent1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [matchLeaf, otherLeaf],
            });
            const root = makeGui({
                getGuiName: () => 'Peripherals',
                getGuiId: () => 'root1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [parent],
            });
            provider.setRoots([root]);
            provider.setFilter({ kind: 'text', text: 'enable' });

            expect(provider.isExpanded(root)).toBe(true);
            expect(provider.isExpanded(parent)).toBe(true);

            provider.collapseAllElements();

            expect(provider.isExpanded(root)).toBe(false);
            expect(provider.isExpanded(parent)).toBe(false);
            expect(provider.getChildren(root)).toEqual([parent]);
            expect(provider.getChildren(parent)).toEqual([matchLeaf]);
        });

        it('expandAllElements expands filtered results without bypassing the filter', () => {
            const matchLeaf = makeGui({ getGuiName: () => 'Enable IRQ', getGuiId: () => 'leaf1' });
            const otherLeaf = makeGui({ getGuiName: () => 'Status Register', getGuiId: () => 'leaf2' });
            const parent = makeGui({
                getGuiName: () => 'Interrupt Controller',
                getGuiId: () => 'parent1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [matchLeaf, otherLeaf],
            });
            const root = makeGui({
                getGuiName: () => 'Peripherals',
                getGuiId: () => 'root1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [parent],
            });
            provider.setRoots([root]);
            provider.setFilter({ kind: 'text', text: 'enable' });
            provider.collapseAllElements();

            provider.expandAllElements();

            expect(provider.isExpanded(root)).toBe(true);
            expect(provider.isExpanded(parent)).toBe(true);
            expect(provider.getChildren(root)).toEqual([parent]);
            expect(provider.getChildren(parent)).toEqual([matchLeaf]);
        });

        it('shows all children when the user expands a matched row without visible children', () => {
            const grandchild = makeGui({ getGuiName: () => 'GC', getGuiId: () => 'gc1' });
            const matchNode = makeGui({
                getGuiName: () => 'MatchMe',
                getGuiId: () => 'm1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [grandchild],
            });
            const root = makeGui({
                getGuiName: () => 'Root',
                getGuiId: () => 'r1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [matchNode],
            });
            provider.setRoots([root]);

            provider.setFilter({ kind: 'text', text: 'MatchMe' });
            // Root is expanded (ancestor), matched node stays collapsed
            expect(provider.isExpanded(root)).toBe(true);
            expect(provider.isExpanded(matchNode)).toBe(false);

            // Before manual toggle, children are filtered (GC doesn't match 'MatchMe')
            expect(provider.getChildren(matchNode)).toEqual([]);

            provider.toggleById(matchNode.getGuiId()!);
            expect(provider.isExpanded(matchNode)).toBe(true);
            expect(provider.getChildren(matchNode)).toEqual([grandchild]);

            provider.setFilter({ kind: 'text', text: 'Match' });
            expect(provider.isExpanded(matchNode)).toBe(false);
            expect(provider.getChildren(matchNode)).toEqual([]);
        });

        it('restores pre-filter expanded state when filter is cleared', () => {
            const child = makeGui({ getGuiName: () => 'Child', getGuiId: () => 'c1' });
            const root = makeGui({
                getGuiName: () => 'Root',
                getGuiId: () => 'session1/root',
                hasGuiChildren: () => true,
                getGuiChildren: () => [child],
            });
            provider.setRoots([root]);

            // Manually expand root
            provider.toggleById(root.getGuiId()!);
            expect(provider.isExpanded(root)).toBe(true);

            // Apply filter — expanded state is saved
            provider.setFilter({ kind: 'text', text: 'Child' });
            expect(provider.isExpanded(root)).toBe(true);

            provider.toggleById('session1/root'); // Show all
            provider.toggleById('session1/root'); // Close
            expect(provider.isExpanded(root)).toBe(false);

            // Clear filter — pre-filter expanded state is restored (root was expanded before filter)
            provider.setFilter(undefined);
            expect(provider.isExpanded(root)).toBe(true);
        });

        it('collapse-then-expand cycle keeps the filtered children', () => {
            // Build a tree where a parent has 3 children but only 1 matches the filter
            const matchLeaf = makeGui({ getGuiName: () => 'Enable IRQ', getGuiId: () => 'leaf1' });
            const otherLeaf1 = makeGui({ getGuiName: () => 'Status Register', getGuiId: () => 'leaf2' });
            const otherLeaf2 = makeGui({ getGuiName: () => 'Priority Level', getGuiId: () => 'leaf3' });
            const parent = makeGui({
                getGuiName: () => 'Interrupt Controller',
                getGuiId: () => 'parent1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [matchLeaf, otherLeaf1, otherLeaf2],
            });
            const root = makeGui({
                getGuiName: () => 'Peripherals',
                getGuiId: () => 'root1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [parent],
            });
            provider.setRoots([root]);

            // Step 1: Apply filter "enable" — only the matching leaf should appear
            provider.setFilter({ kind: 'text', text: 'enable' });

            // Root and parent are visible (ancestors of match)
            expect(provider.getChildren()).toEqual([root]);
            expect(provider.getChildren(root)).toEqual([parent]);

            // Parent's children: only the matching leaf
            const filteredChildren = provider.getChildren(parent);
            expect(filteredChildren).toEqual([matchLeaf]);
            expect(filteredChildren).not.toContain(otherLeaf1);
            expect(filteredChildren).not.toContain(otherLeaf2);

            // Ancestors are auto-expanded to reveal matches
            expect(provider.isExpanded(root)).toBe(true);
            expect(provider.isExpanded(parent)).toBe(true);

            provider.toggleById(parent.getGuiId()!); // Show all
            provider.toggleById(parent.getGuiId()!); // Close
            expect(provider.isExpanded(parent)).toBe(false);

            provider.toggleById(parent.getGuiId()!);
            expect(provider.getChildren(parent)).toEqual([matchLeaf]);
        });

        it('collapse-then-expand preserves child filter state', () => {
            // Deep tree: root → mid → sub → [leaf(match), otherLeaf]
            //                   mid → collapsedSub → [x]
            const leaf = makeGui({ getGuiName: () => 'Enable Feature', getGuiId: () => 'leaf1' });
            const otherLeaf = makeGui({ getGuiName: () => 'Other Setting', getGuiId: () => 'leaf2' });
            const sub = makeGui({
                getGuiName: () => 'SubGroup',
                getGuiId: () => 'sub1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [leaf, otherLeaf],
            });
            const collapsedSub = makeGui({
                getGuiName: () => 'CollapsedGroup',
                getGuiId: () => 'csub1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [makeGui({ getGuiName: () => 'X', getGuiId: () => 'x1' })],
            });
            const mid = makeGui({
                getGuiName: () => 'MidGroup',
                getGuiId: () => 'mid1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [sub, collapsedSub],
            });
            const root = makeGui({
                getGuiName: () => 'Root',
                getGuiId: () => 'root1',
                hasGuiChildren: () => true,
                getGuiChildren: () => [mid],
            });
            provider.setRoots([root]);

            // Apply filter — ancestors and sub auto-expanded
            provider.setFilter({ kind: 'text', text: 'enable' });

            provider.toggleById('mid1'); // Show all
            provider.toggleById('mid1'); // Close
            provider.toggleById('mid1'); // Reopen filtered
            const midChildren = provider.getChildren(mid);
            expect(midChildren).toEqual([sub]);

            // Sub keeps its filter auto-expansion (has matching descendant 'Enable Feature')
            expect(provider.isExpanded(sub)).toBe(true);

            // Sub's children still filtered — only the matching leaf shown
            expect(provider.getChildren(sub)).toEqual([leaf]);

            // CollapsedSub has no matching descendants → stays collapsed
            expect(provider.isExpanded(collapsedSub)).toBe(false);
        });
    });

    describe('coverage: edge cases', () => {
        let provider: ComponentViewerTreeDataProvider;

        beforeEach(() => {
            provider = new ComponentViewerTreeDataProvider();
        });

        it('clearing filter when no saved state does not throw', () => {
            // Call setFilter(undefined) without ever setting a filter first
            provider.setFilter(undefined);
            expect(provider.isFilterActive).toBe(false);
        });

        it('nodeMatchesFilter handles null name and value', () => {
            const node = makeGui({
                getGuiName: () => undefined,
                getGuiValue: () => undefined,
                getGuiId: () => 'n1',
            });
            provider.setRoots([node]);
            provider.setFilter({ kind: 'text', text: 'something' });
            // Node with null name/value should not match
            expect(provider.getChildren()).toEqual([]);
        });

        it('filters children of an ancestor without a row ID', () => {
            const child = makeGui({ getGuiName: () => 'Match', getGuiId: () => 'c1' });
            const noIdParent = makeGui({
                getGuiName: () => 'NoIdParent',
                getGuiId: () => undefined,
                hasGuiChildren: () => true,
                getGuiChildren: () => [child],
            });
            provider.setRoots([noIdParent]);
            provider.setFilter({ kind: 'text', text: 'Match' });
            expect(provider.getChildren(noIdParent)).toEqual([child]);
            expect(provider.isExpanded(noIdParent)).toBe(true);
        });

        it('Expand All skips elements without a row ID', () => {
            const noIdNode = makeGui({
                getGuiName: () => 'NoId',
                getGuiId: () => undefined,
                hasGuiChildren: () => true,
                getGuiChildren: () => [],
            });
            provider.setRoots([noIdNode]);
            provider.expandAllElements();
            expect(provider.isExpanded(noIdNode)).toBe(false);
        });


    });

    it('isExpanded() returns false for undefined IDs', () => {
        const noId = makeGui({ getGuiId: () => undefined });
        expect(provider.isExpanded(noId)).toBe(false);
    });

    it('toggleById() expands and collapses by ID and fires change event', () => {
        const root = makeGui({
            getGuiId: () => 'session1/node',
            hasGuiChildren: () => true,
        });
        provider.setRoots([root]);
        mockFire.mockClear();

        // Expand by ID
        provider.toggleById('session1/node');
        expect(provider.isExpanded(root)).toBe(true);
        expect(mockFire).toHaveBeenCalledTimes(1);

        // Collapse by ID
        provider.toggleById('session1/node');
        expect(provider.isExpanded(root)).toBe(false);
        expect(mockFire).toHaveBeenCalledTimes(2);
    });

    it('shows every direct detail of a filtered or pinned IRQ while restricting the interrupt list', () => {
        const enable = makeGui({ getGuiId: () => 'enable', getGuiName: () => 'Enable', getGuiValue: () => '1' });
        const priority = makeGui({ getGuiId: () => 'priority', getGuiName: () => 'Priority' });
        const irq = makeGui({ getGuiId: () => 'irq', getGuiName: () => 'DMA', getGuiValue: () => 'En 1',
            hasGuiChildren: () => true, getGuiChildren: () => [enable, priority] });
        const sibling = makeGui({ getGuiId: () => 'sibling', getGuiName: () => 'Timer', getGuiValue: () => 'En 1' });
        const vectors = makeGui({ getGuiId: () => 'vectors', hasGuiChildren: () => true, getGuiChildren: () => [irq, sibling] });
        provider.setRoots([vectors]);

        provider.setFilter({ kind: 'field', label: 'DMA', value: 'En 1' });
        expect(provider.getChildren(vectors)).toEqual([irq]);
        provider.toggleById('irq');
        expect(provider.getChildren(irq)).toEqual([enable, priority]);

        provider.setFilter({ kind: 'field', label: 'Enable', value: '1' });
        expect(provider.getChildren(vectors)).toEqual([irq]);
        expect(provider.isExpanded(irq)).toBe(true);
        expect(provider.getChildren(irq)).toEqual([enable, priority]);
        provider.toggleById('irq');
        expect(provider.isExpanded(irq)).toBe(false);
        provider.toggleById('irq');
        expect(provider.getChildren(irq)).toEqual([enable, priority]);

        provider.setFilter(undefined);
        provider.togglePin(irq);
        provider.toggleById('vectors');
        provider.toggleById('vectors');
        expect(provider.isPinsOnly(vectors)).toBe(true);
        provider.toggleById('irq');
        expect(provider.isExpanded(irq)).toBe(true);
        expect(provider.getChildren(irq)).toEqual([enable, priority]);
        expect(provider.getChildren(vectors)).toEqual([irq]);
    });

    it('cycles through pins only and restores that state after filtering', () => {
        const pin = makeGui({ getGuiId: () => 'pin', getGuiValue: () => 'En 0' });
        const match = makeGui({ getGuiId: () => 'match', getGuiValue: () => 'En 1' });
        const hidden = makeGui({ getGuiId: () => 'hidden', getGuiValue: () => 'En 0' });
        const group = makeGui({ getGuiId: () => 'group', hasGuiChildren: () => true, getGuiChildren: () => [pin, match, hidden] });
        const root = makeGui({ getGuiId: () => 'root', hasGuiChildren: () => true, getGuiChildren: () => [group] });
        provider.setRoots([root]);
        provider.togglePin(root);
        provider.togglePin(pin);
        expect(root.isPinned).toBeUndefined();
        expect(pin.isPinned).toBe(true);

        provider.toggleById('root');
        expect(provider.isExpanded(root)).toBe(true);
        provider.toggleById('root');
        expect(provider.isPinsOnly(root)).toBe(true);
        expect(provider.isExpanded(group)).toBe(true);
        expect(provider.getChildren(group)).toEqual([pin]);
        provider.toggleById('root');
        expect(provider.isExpanded(root)).toBe(false);
        expect(pin.isPinned).toBe(true);
        provider.toggleById('root');
        provider.toggleById('root');

        provider.setFilter({ kind: 'text', text: 'En 1' });
        expect(provider.isExpanded(root)).toBe(true);
        expect(provider.isPinsOnly(root)).toBe(false);
        expect(provider.getChildren(group)).toEqual([pin, match]);
        provider.toggleById('root');
        expect(provider.isShowingAllChildrenDuringFilter(root)).toBe(true);
        expect(provider.getChildren(group)).toEqual([pin, match]);
        provider.toggleById('root');
        expect(provider.isExpanded(root)).toBe(false);
        provider.toggleById('root');
        expect(provider.isExpanded(root)).toBe(true);
        expect(provider.isShowingAllChildrenDuringFilter(root)).toBe(false);
        expect(provider.getChildren(group)).toEqual([pin, match]);

        provider.setFilter(undefined);
        expect(provider.isPinsOnly(root)).toBe(true);
        expect(provider.getChildren(group)).toEqual([pin]);
    });
});
