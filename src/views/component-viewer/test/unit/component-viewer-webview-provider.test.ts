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
 * Unit tests for ComponentViewerWebviewProvider.
 */

import * as vscode from 'vscode';
import type { ScvdGuiInterface } from '../../model/scvd-gui-interface';
import type { HostToWebviewMessage, FlatRow } from '../../../../webviews/tree-table/src/types';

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
import { ComponentViewerWebviewProvider } from '../../component-viewer-webview-provider';

const makeGui = (opts: Partial<ScvdGuiInterface>): ScvdGuiInterface => ({
    getGuiName: () => 'Node',
    getGuiValue: () => 'Value',
    getGuiId: () => 'id-1',
    hasGuiChildren: () => false,
    getGuiChildren: () => [],
    isRootInstance: false,
    isLocked: false,
    ...opts,
});

/** Create a mock WebviewView with message capture. */
function makeMockWebviewView() {
    let messageHandler: ((msg: unknown) => void) | undefined;
    const disposeHandlers: (() => void)[] = [];
    const postedMessages: unknown[] = [];
    const webview = {
        options: {} as Record<string, unknown>,
        html: '',
        cspSource: 'https://test-csp-source',
        onDidReceiveMessage: jest.fn((handler: (msg: unknown) => void) => {
            messageHandler = handler;
            return { dispose: jest.fn() };
        }),
        asWebviewUri: jest.fn((uri: { path: string }) => uri),
        postMessage: jest.fn((msg: unknown) => {
            postedMessages.push(msg);
            return Promise.resolve(true);
        }),
    };
    const view = {
        webview,
        viewType: 'cmsis-debugger.componentViewer',
        onDidDispose: jest.fn((fn: () => void) => {
            disposeHandlers.push(fn);
            return { dispose: jest.fn() };
        }),
    };
    return {
        view: view as unknown as import('vscode').WebviewView,
        getHtml: () => webview.html,
        getPostedMessages: () => postedMessages as HostToWebviewMessage[],
        getLastUpdateMessage: () => {
            const msgs = postedMessages as HostToWebviewMessage[];
            return msgs.filter(m => m.type === 'update').at(-1);
        },
        sendMessage: (msg: unknown) => messageHandler?.(msg),
        triggerDispose: () => disposeHandlers.forEach(fn => fn()),
    };
}

/** Flush the microtask queue so coalesced renders run and post their messages. */
const flush = () => new Promise<void>(resolve => setImmediate(resolve));

describe('ComponentViewerWebviewProvider', () => {
    let dataProvider: ComponentViewerTreeDataProvider;
    let webviewProvider: ComponentViewerWebviewProvider;

    beforeEach(() => {
        dataProvider = new ComponentViewerTreeDataProvider();
        webviewProvider = new ComponentViewerWebviewProvider(dataProvider, vscode.Uri.file('/test-extension'));
    });

    it('binds context commands to the clicked revision until replacement, expiry or disposal', async () => {
        const mock = makeMockWebviewView();
        const original = makeGui({ getGuiValue: () => 'En 1' });
        dataProvider.setRoots([original]);
        webviewProvider.resolveWebviewView(mock.view, {} as never, {} as never);
        await flush();
        const revision = mock.getLastUpdateMessage()?.revision;
        const open = (invocation: string) => mock.sendMessage({ type: 'context', invocation, revision, id: 'id-1' });
        dataProvider.setRoots([makeGui({ getGuiValue: () => 'En 0' })]);
        await flush();
        expect(mock.getLastUpdateMessage()?.rows[0].value).toBe('En 0');
        open('one');
        open('two');
        expect(webviewProvider.takeMenu('one', 'id-1')).toBeUndefined();
        expect(webviewProvider.takeMenu('two', 'id-1')).toBe(original);
        expect(webviewProvider.takeMenu('two', 'id-1')).toBeUndefined();
        jest.useFakeTimers();
        try {
            open('expired');
            jest.advanceTimersByTime(60_000);
            expect(webviewProvider.takeMenu('expired', 'id-1')).toBeUndefined();
            open('switch');
            webviewProvider.bindSession('other', {});
            expect(webviewProvider.takeMenu('switch', 'id-1')).toBeUndefined();
            open('old-revision');
            expect(webviewProvider.takeMenu('old-revision', 'id-1')).toBeUndefined();
        } finally {
            jest.useRealTimers();
        }
        await flush();
        mock.sendMessage({ type: 'context', invocation: 'dispose', revision: mock.getLastUpdateMessage()?.revision, id: 'id-1' });
        mock.triggerDispose();
        expect(webviewProvider.takeMenu('dispose', 'id-1')).toBeUndefined();
    });

    it('sets an HTML shell with a #root element on resolveWebviewView', () => {
        const { view, getHtml } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);
        expect(getHtml()).toContain('<div id="root">');
        expect(getHtml()).toContain('Content-Security-Policy');
    });

    it('sends an update message with empty rows when no roots are set', async () => {
        const { view, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);
        await flush();
        const msg = getLastUpdateMessage();
        expect(msg).toBeDefined();
        expect(msg?.rows).toHaveLength(0);
    });

    it('starts blank when no debug session has provided data yet', async () => {
        const { view, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);
        await flush();
        const msg = getLastUpdateMessage();
        expect(msg?.loading).toBe(false);
        expect(msg?.emptyMessage).toBe('');
    });

    it('can show no-data text after a debug session starts loading data', async () => {
        const { view, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);

        webviewProvider.setEmptyMessage('No component data available');
        webviewProvider.setLoading(false);

        await flush();
        const msg = getLastUpdateMessage();
        expect(msg?.loading).toBe(false);
        expect(msg?.emptyMessage).toBe('No component data available');
    });

    it('coalesces back-to-back state changes in the same tick into a single update', async () => {
        const { view, getPostedMessages } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);
        await flush();
        const baseline = getPostedMessages().filter(m => m.type === 'update').length;

        webviewProvider.setLoading(true);
        webviewProvider.setEmptyMessage('No component data available');
        webviewProvider.setLoading(false);
        // No flush yet — all three changes happen within the same tick.
        expect(getPostedMessages().filter(m => m.type === 'update')).toHaveLength(baseline);

        await flush();
        const updates = getPostedMessages().filter(m => m.type === 'update');
        expect(updates).toHaveLength(baseline + 1);
        const last = updates.at(-1) as HostToWebviewMessage;
        expect(last.loading).toBe(false);
        expect(last.emptyMessage).toBe('No component data available');
    });

    it('shows a filter-specific empty message when an active filter has no matches', async () => {
        const root = makeGui({ getGuiName: () => 'VisibleName', getGuiId: () => 'r1' });
        dataProvider.setRoots([root]);
        dataProvider.setFilter({ kind: 'text', text: 'NoSuchNode' });

        const { view, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);

        await flush();
        const msg = getLastUpdateMessage();
        expect(msg?.rows).toHaveLength(0);
        expect(msg?.emptyMessage).toBe('No matching filter results');
    });

    it('shows the rendered filter in the view caption and restores it when a preview is cancelled', async () => {
        dataProvider.setFilter({ kind: 'field', label: 'Pending', value: '1' });
        const { view } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);
        await flush();
        expect(view.description).toBe('(Filter: Pending: 1)');

        const restore = dataProvider.captureFilterState();
        dataProvider.setFilter({ kind: 'text', text: 'Pend 0' });
        await flush();
        expect(view.description).toBe('(Filter: Pend 0)');

        restore();
        await flush();
        expect(view.description).toBe('(Filter: Pending: 1)');

        dataProvider.setFilter(undefined);
        await flush();
        expect(view.description).toBe('');
    });

    it('sends a row for each root node with correct cell data', async () => {
        const root = makeGui({ getGuiName: () => 'MyName', getGuiValue: () => 'MyVal', getGuiId: () => 'r1' });
        dataProvider.setRoots([root]);
        const { view, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);
        await flush();
        const msg = getLastUpdateMessage();
        expect(msg?.rows).toHaveLength(1);
        expect(msg?.rows[0].name).toBe('MyName');
        expect(msg?.rows[0].value).toBe('MyVal');
        expect(msg?.rows[0].id).toBe('r1');
        expect(msg?.rows[0]).not.toHaveProperty('tooltipBody');
        expect(msg?.rows[0]).not.toHaveProperty('tooltipInfo');
        expect(msg?.rows[0]).not.toHaveProperty('tooltipChildren');
    });

    it('includes children of expanded nodes', async () => {
        const child = makeGui({ getGuiName: () => 'Child', getGuiId: () => 'c1' });
        const parent = makeGui({
            getGuiName: () => 'Parent',
            getGuiId: () => 'p1',
            hasGuiChildren: () => true,
            getGuiChildren: () => [child],
        });
        dataProvider.setRoots([parent]);
        dataProvider.toggleById(parent.getGuiId()!);

        const { view, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);
        await flush();
        const rows = getLastUpdateMessage()?.rows ?? [];
        expect(rows.some(r => r.name === 'Parent')).toBe(true);
        expect(rows.some(r => r.name === 'Child')).toBe(true);
    });

    it('shows only immediate children in the tooltip of a collapsed row', async () => {
        const child = makeGui({
            getGuiName: () => 'Flags',
            getGuiValue: () => 'zero, carry',
            info: 'Child description',
            hasGuiChildren: () => true,
            getGuiChildren: () => [makeGui({ getGuiName: () => 'Grandchild' })],
        });
        const nameOnly = makeGui({ getGuiName: () => 'Details', getGuiValue: () => undefined });
        const valueOnly = makeGui({ getGuiName: () => undefined, getGuiValue: () => '0' });
        const blank = makeGui({ getGuiName: () => ' ', getGuiValue: () => '' });
        const parent = makeGui({
            getGuiName: () => 'Parent',
            getGuiId: () => 'p1',
            info: 'Parent description',
            hasGuiChildren: () => true,
            getGuiChildren: () => [child, nameOnly, blank, valueOnly],
        });
        dataProvider.setRoots([parent]);
        // Not expanded

        const { view, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);
        await flush();
        const rows = getLastUpdateMessage()?.rows ?? [];
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({
            name: 'Parent', expanded: false, tooltipInfo: 'Parent description',
            tooltipChildren: [
                { label: 'Flags', value: 'zero, carry' },
                { label: 'Details', value: '' },
                { label: '', value: '0' },
            ],
        });
    });

    it('omits groups without values from a mixed preview and keeps their own details available', async () => {
        const counter = makeGui({ getGuiName: () => 'Thread objects', getGuiValue: () => 'Alloc: 0' });
        const counters = makeGui({
            getGuiId: () => 'counters',
            getGuiName: () => 'Object Memory usage counters',
            getGuiValue: () => '',
            hasGuiChildren: () => true,
            getGuiChildren: () => [counter],
        });
        const tickCount = makeGui({ getGuiName: () => 'Kernel Tick Count', getGuiValue: () => '0' });
        const system = makeGui({
            getGuiId: () => 'system',
            getGuiName: () => 'System',
            hasGuiChildren: () => true,
            getGuiChildren: () => [counters, tickCount],
        });
        dataProvider.setRoots([system]);
        dataProvider.toggleById(system.getGuiId()!);

        const { view, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);
        await flush();
        const rows = getLastUpdateMessage()?.rows ?? [];
        expect(rows[0]?.tooltipChildren).toEqual([{ label: 'Kernel Tick Count', value: '0' }]);
        expect(rows.find(row => row.id === 'counters')?.tooltipChildren)
            .toEqual([{ label: 'Thread objects', value: 'Alloc: 0' }]);
    });

    it('keeps group names in a preview when all immediate children lack values', async () => {
        const child = makeGui({});
        const system = makeGui({
            getGuiName: () => 'System',
            getGuiValue: () => undefined,
            hasGuiChildren: () => true,
            getGuiChildren: () => [child],
        });
        const threads = makeGui({
            getGuiName: () => 'Threads',
            getGuiValue: () => '  ',
            hasGuiChildren: () => true,
            getGuiChildren: () => [child],
        });
        const rtx = makeGui({
            getGuiId: () => 'rtx',
            getGuiName: () => 'RTX RTOS',
            hasGuiChildren: () => true,
            getGuiChildren: () => [system, threads],
        });
        dataProvider.setRoots([rtx]);

        const { view, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);
        await flush();
        expect(getLastUpdateMessage()?.rows[0]?.tooltipChildren).toEqual([
            { label: 'System', value: '' }, { label: 'Threads', value: '' },
        ]);
    });

    it('auto-expands filtered terms in serialized rows', async () => {
        const child = makeGui({ getGuiName: () => 'MatchChild', getGuiId: () => 'c1' });
        const hidden = makeGui({ getGuiName: () => 'Priority', getGuiValue: () => '128', getGuiId: () => 'c2' });
        const parent = makeGui({
            getGuiName: () => 'Parent',
            getGuiId: () => 'p1',
            hasGuiChildren: () => true,
            getGuiChildren: () => [child, hidden],
        });
        dataProvider.setRoots([parent]);
        dataProvider.setFilter({ kind: 'text', text: 'MatchChild' });

        const { view, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);
        await flush();
        const rows = getLastUpdateMessage()?.rows ?? [];
        expect(rows.map(row => row.name)).toEqual(['Parent', 'MatchChild']);
        expect(rows[0]).toMatchObject({
            expanded: true,
            tooltipChildren: [{ label: 'MatchChild', value: 'Value' }, { label: 'Priority', value: '128' }],
        });
    });

    it('cycles a filtered parent through all children, closed and filtered results', async () => {
        const index = makeGui({ getGuiId: () => 'index', getGuiName: () => 'Index' });
        const priority = makeGui({ getGuiId: () => 'priority', getGuiName: () => 'Priority' });
        const match = makeGui({
            getGuiId: () => 'match', getGuiValue: () => 'En 1',
            hasGuiChildren: () => true, getGuiChildren: () => [index, priority],
        });
        const pin = makeGui({ getGuiId: () => 'pin', getGuiValue: () => 'En 0' });
        const hidden = makeGui({ getGuiId: () => 'hidden', getGuiValue: () => 'En 0' });
        const parent = makeGui({
            getGuiId: () => 'parent', hasGuiChildren: () => true, getGuiChildren: () => [match, pin, hidden],
        });
        const root = makeGui({ getGuiId: () => 'root', hasGuiChildren: () => true, getGuiChildren: () => [parent] });
        dataProvider.setRoots([root]);
        dataProvider.togglePin(pin);
        dataProvider.setFilter({ kind: 'text', text: 'En 1' });
        webviewProvider.onToggle = id => dataProvider.toggleById(id);

        const { view, sendMessage, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);
        const rowIds = () => getLastUpdateMessage()?.rows.map(row => row.id);
        const expansion = (id: string) => getLastUpdateMessage()?.rows.find(row => row.id === id)?.filterExpansion;
        const toggle = async (id: string): Promise<void> => {
            sendMessage({ type: 'toggle', id });
            await flush();
        };

        await flush();
        expect(rowIds()).toEqual(['root', 'parent', 'match', 'pin']);
        expect(expansion('parent')).toBe('filtered');
        await toggle('match');
        expect(rowIds()).toEqual(['root', 'parent', 'match', 'index', 'priority', 'pin']);
        expect(expansion('match')).toBe('all');

        await toggle('parent');
        expect(rowIds()).toEqual(['root', 'parent', 'match', 'index', 'priority', 'pin', 'hidden']);
        expect(expansion('parent')).toBe('all');
        expect(expansion('root')).toBe('filtered');
        await toggle('parent');
        expect(rowIds()).toEqual(['root', 'parent']);
        expect(expansion('parent')).toBeUndefined();
        await toggle('parent');
        expect(rowIds()).toEqual(['root', 'parent', 'match', 'index', 'priority', 'pin']);
        expect(expansion('parent')).toBe('filtered');
        expect(expansion('match')).toBe('all');
        expect(getLastUpdateMessage()?.rows.find(row => row.id === 'pin')?.pinned).toBe(true);
        expect(dataProvider.filter).toEqual({ kind: 'text', text: 'En 1' });
    });

    it('sends a new update message when the tree requests a refresh', async () => {
        const { view, getPostedMessages } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);
        await flush();
        expect(getPostedMessages().filter(m => m.type === 'update')).toHaveLength(1);

        const root = makeGui({ getGuiName: () => 'Added', getGuiId: () => 'a1' });
        dataProvider.setRoots([root]);
        await flush();

        const updates = getPostedMessages().filter(m => m.type === 'update');
        expect(updates).toHaveLength(2);
        expect((updates[1] as HostToWebviewMessage & { rows: FlatRow[] }).rows[0].name).toBe('Added');
    });

    it('forwards toggle messages to onToggle callback', () => {
        const toggle = jest.fn();
        webviewProvider.onToggle = toggle;

        const { view, sendMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);

        sendMessage({ type: 'toggle', id: 'node-1' });
        expect(toggle).toHaveBeenCalledWith('node-1');
    });

    it('forwards lock messages to onLock callback', () => {
        const lock = jest.fn();
        webviewProvider.onLock = lock;

        const { view, sendMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);

        sendMessage({ type: 'lock', id: 'root-1' });
        expect(lock).toHaveBeenCalledWith('root-1');
    });

    it('pins a current child and ignores a click from before the refresh', async () => {
        const child = makeGui({ getGuiId: () => 'child' });
        const root = makeGui({ getGuiId: () => 'root', hasGuiChildren: () => true, getGuiChildren: () => [child] });
        dataProvider.setRoots([root]);
        dataProvider.toggleById(root.getGuiId()!);
        const { view, sendMessage, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);
        await flush();
        const rows = getLastUpdateMessage()?.rows;
        expect(rows?.[0].pinTarget).toBeUndefined();
        const target = rows?.[1].pinTarget;
        expect(target).toEqual(expect.any(Number));
        sendMessage({ type: 'pin', id: 'child', target });
        expect(child.isPinned).toBe(true);

        const replacement = makeGui({ getGuiId: () => 'child' });
        dataProvider.setRoots([{ ...root, getGuiChildren: () => [replacement] }]);
        expect(replacement.isPinned).toBe(true);
        sendMessage({ type: 'pin', id: 'child', target });
        expect(replacement.isPinned).toBe(true);
        dataProvider.refresh();
        await flush();
        const current = getLastUpdateMessage()?.rows.find(row => row.id === 'child')?.pinTarget;
        sendMessage({ type: 'pin', id: 'child', target: current });
        expect(replacement.isPinned).toBe(false);
    });

    it('notifies the webview to reset local UI state on resetViewState', async () => {
        const { view, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);
        await flush();

        webviewProvider.resetViewState();
        await flush();

        expect(getLastUpdateMessage()?.resetViewState).toBe(true);
    });

    it('re-sends the current data when the webview reports it is ready', async () => {
        const root = makeGui({ getGuiName: () => 'Ready', getGuiId: () => 'r1' });
        dataProvider.setRoots([root]);

        const { view, getPostedMessages, sendMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);
        await flush();
        const baseline = getPostedMessages().filter(m => m.type === 'update').length;

        sendMessage({ type: 'ready' });
        await flush();

        const updates = getPostedMessages().filter(m => m.type === 'update');
        expect(updates.length).toBe(baseline + 1);
        expect((updates.at(-1) as HostToWebviewMessage & { rows: FlatRow[] }).rows[0].name).toBe('Ready');
    });

    it('marks root instances with lockEnabled=true in the row', async () => {
        const root = makeGui({
            getGuiName: () => 'RTX',
            isRootInstance: true,
            isLocked: false,
            getGuiId: () => 'r1',
        });
        dataProvider.setRoots([root]);

        const { view, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);

        await flush();
        const row = getLastUpdateMessage()?.rows[0];
        expect(row?.lockEnabled).toBe(true);
        expect(row?.locked).toBe(false);
    });

    it('marks locked root instances with locked=true in the row', async () => {
        const root = makeGui({
            getGuiName: () => 'RTX',
            isRootInstance: true,
            isLocked: true,
            getGuiId: () => 'r1',
        });
        dataProvider.setRoots([root]);

        const { view, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);

        await flush();
        const row = getLastUpdateMessage()?.rows[0];
        expect(row?.lockEnabled).toBe(true);
        expect(row?.locked).toBe(true);
    });

    it('passes raw name and value strings without HTML escaping', async () => {
        const node = makeGui({
            getGuiName: () => '<b>bold</b>',
            getGuiValue: () => 'a & b',
            getGuiId: () => 'n1',
        });
        dataProvider.setRoots([node]);

        const { view, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);

        await flush();
        const row = getLastUpdateMessage()?.rows[0];
        // Raw strings go into name/value — React handles escaping
        expect(row?.name).toBe('<b>bold</b>');
        expect(row?.value).toBe('a & b');
    });

    it('cleans up on dispose', () => {
        const { view, triggerDispose } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);
        triggerDispose();

        // After dispose, refresh should be a no-op (no-op since _view is cleared).
        expect(() => dataProvider.refresh()).not.toThrow();
    });

    it('sets correct depth values for nested children', async () => {
        const grandchild = makeGui({ getGuiName: () => 'GC', getGuiId: () => 'gc1' });
        const child = makeGui({
            getGuiName: () => 'Child',
            getGuiId: () => 'c1',
            hasGuiChildren: () => true,
            getGuiChildren: () => [grandchild],
        });
        const root = makeGui({
            getGuiName: () => 'Root',
            getGuiId: () => 'r1',
            hasGuiChildren: () => true,
            getGuiChildren: () => [child],
        });
        dataProvider.setRoots([root]);
        dataProvider.toggleById(root.getGuiId()!);
        dataProvider.toggleById(child.getGuiId()!);

        const { view, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);

        await flush();
        const rows = getLastUpdateMessage()?.rows ?? [];
        const rootRow = rows.find(r => r.name === 'Root');
        const childRow = rows.find(r => r.name === 'Child');
        const gcRow = rows.find(r => r.name === 'GC');

        expect(rootRow?.depth).toBe(0);
        expect(childRow?.depth).toBe(1);
        expect(gcRow?.depth).toBe(2);
    });

    it('sends updated data when the data provider fires onDidChangeTreeData', async () => {
        const { view, getPostedMessages } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);
        await flush();

        dataProvider.setRoots([makeGui({ getGuiName: () => 'Dynamic', getGuiId: () => 'd1' })]);
        await flush();

        const updates = getPostedMessages().filter(m => m.type === 'update');
        expect(updates).toHaveLength(2);
        expect(updates[1].rows[0].name).toBe('Dynamic');
    });

    it('skips a node whose getGuiId returns undefined', async () => {
        const good = makeGui({ getGuiName: () => 'Good', getGuiId: () => 'ok' });
        const bad = makeGui({ getGuiName: () => 'Bad', getGuiId: () => undefined });
        dataProvider.setRoots([good, bad]);

        const { view, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);

        await flush();
        const rows = getLastUpdateMessage()?.rows ?? [];
        expect(rows.some(r => r.name === 'Good')).toBe(true);
        expect(rows.some(r => r.name === 'Bad')).toBe(false);
    });

    it('uses empty string for missing name or value', async () => {
        const nodeNameOnly = makeGui({
            getGuiName: () => 'OnlyName',
            getGuiValue: () => undefined,
            getGuiId: () => 'n1',
        });
        const nodeValueOnly = makeGui({
            getGuiName: () => undefined,
            getGuiValue: () => 'OnlyValue',
            getGuiId: () => 'v1',
        });

        dataProvider.setRoots([nodeNameOnly, nodeValueOnly]);

        const { view, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);

        await flush();
        const rows = getLastUpdateMessage()?.rows ?? [];
        const nameOnlyRow = rows.find(r => r.id === 'n1');
        const valueOnlyRow = rows.find(r => r.id === 'v1');

        expect(nameOnlyRow?.name).toBe('OnlyName');
        expect(nameOnlyRow?.value).toBe('');
        expect(valueOnlyRow?.name).toBe('');
        expect(valueOnlyRow?.value).toBe('OnlyValue');
    });

    it('includes a node with neither name nor value using its id', async () => {
        const nodeNeither = makeGui({
            getGuiName: () => undefined,
            getGuiValue: () => undefined,
            getGuiId: () => 'e1',
        });
        dataProvider.setRoots([nodeNeither]);

        const { view, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);

        await flush();
        const rows = getLastUpdateMessage()?.rows ?? [];
        expect(rows.some(r => r.id === 'e1')).toBe(true);
    });

    it('includes the CSP meta tag in the HTML shell', () => {
        const { view, getHtml } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);
        expect(getHtml()).toContain('Content-Security-Policy');
    });

    it('marks expanded rows with expanded=true', async () => {
        const child = makeGui({ getGuiName: () => 'Child', getGuiId: () => 'c1' });
        const parent = makeGui({
            getGuiName: () => 'Parent',
            getGuiId: () => 'p1',
            hasGuiChildren: () => true,
            getGuiChildren: () => [child],
        });
        dataProvider.setRoots([parent]);
        dataProvider.toggleById(parent.getGuiId()!);

        const { view, getLastUpdateMessage } = makeMockWebviewView();
        webviewProvider.resolveWebviewView(view, {} as never, {} as never);

        await flush();
        const rows = getLastUpdateMessage()?.rows ?? [];
        const parentRow = rows.find(r => r.id === 'p1');
        expect(parentRow?.expanded).toBe(true);
        expect(parentRow?.hasChildren).toBe(true);
    });
});
