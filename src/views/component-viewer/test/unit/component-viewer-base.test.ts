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
 * Unit test for ComponentViewerBase class.
 */

import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import type { DebugProtocol } from '@vscode/debugprotocol';
import type { GDBTargetDebugTracker } from '../../../../debug-session';
import type { GDBTargetDebugSession } from '../../../../debug-session/gdbtarget-debug-session';
import { componentViewerLogger } from '../../../../logger';
import { extensionContextFactory } from '../../../../__test__/vscode.factory';
import { treeDataProviderFactory } from '../../__test__/component-viewer-parts.factory';
import { ComponentViewerInstancesWrapper, ScvdCollector, UpdateReason } from '../../component-viewer-base';
import { ComponentViewerBase } from '../../component-viewer-base';
import { ComponentViewerTreeDataProvider } from '../../component-viewer-tree-view';
import type { ScvdGuiInterface } from '../../model/scvd-gui-interface';
import { debugSessionFactory, trackerFactory, OnRefreshCallback, Session, TrackerCallbacks } from '../../../../debug-session/__test__/debug-session.factory';
import * as stateTargets from '../../component-view-state-target';
import { readViewState } from '../../component-view-state-store';
import { ComponentViewerWebviewProvider } from '../../component-viewer-webview-provider';
import { clearComponentViewerState, readProjectViewerState } from '../../../dynamic-view-states';


const instanceFactory = jest.fn(() => ({
    readModel: jest.fn().mockResolvedValue(undefined),
    update: jest.fn().mockResolvedValue(undefined),
    getGuiTree: jest.fn<ScvdGuiInterface[] | undefined, []>(() => []),
    updateActiveSession: jest.fn(),
    cancelExecution: jest.fn(),
    setSvdPath: jest.fn(),
    getInstanceKey: jest.fn<string | undefined, []>(() => undefined),
}));

jest.mock('../../component-viewer-instance', () => ({
    ComponentViewerInstance: jest.fn(() => instanceFactory()),
}));

jest.mock('../../../../logger', () => ({
    logger: {
        debug: jest.fn(),
        info: jest.fn(),
        error: jest.fn(),
    },
    componentViewerLogger: {
        debug: jest.fn(),
        info: jest.fn(),
        error: jest.fn(),
        warn: jest.fn(),
        trace: jest.fn(),
    },
}));

jest.mock('../../../dynamic-view-states', () => ({
    clearComponentViewerState: jest.fn().mockResolvedValue(undefined),
    readProjectViewerState: jest.fn(),
}));

function asMockedFunction<Args extends unknown[], Return>(
    fn: (...args: Args) => Return
): jest.MockedFunction<(...args: Args) => Return> {
    return fn as unknown as jest.MockedFunction<(...args: Args) => Return>;
}

class TestClassScvdCollector implements ScvdCollector {
    public async getScvdFilePaths(session: GDBTargetDebugSession): Promise<string[]> {
        // Lightweight implementation based on session logic
        const cbuildRunReader = await session.getCbuildRun();
        return cbuildRunReader?.getScvdFilePaths() ?? [];
    }
}

class TestClass extends ComponentViewerBase {
    public lockRow(id: string): void {
        this.handleLockInstanceById(id);
    }

    public constructor(
        context: vscode.ExtensionContext,
        componentViewerTreeDataProvider: ComponentViewerTreeDataProvider,
    ) {
        super(
            context,
            componentViewerTreeDataProvider,
            new TestClassScvdCollector(),
            'Test Class',
            'testClass');
    }
};

const getUpdateInstances = (controller: TestClass) =>
    (controller as unknown as { updateInstances: (reason: UpdateReason) => Promise<void> }).updateInstances.bind(controller);

const getSchedulePendingUpdate = (controller: TestClass) =>
    (controller as unknown as { schedulePendingUpdate: (reason: UpdateReason) => void }).schedulePendingUpdate.bind(controller);

const getRunUpdate = (controller: TestClass) =>
    (controller as unknown as { runUpdate: (reason: UpdateReason) => Promise<void> }).runUpdate.bind(controller);

const getReadScvdFiles = (controller: TestClass) =>
    (controller as unknown as { readScvdFiles: (t: TrackerCallbacks, s?: Session) => Promise<void> }).readScvdFiles.bind(controller);

// Local test mocks
const makeMemoryEvent = (): DebugProtocol.MemoryEvent => ({
    event: 'memory',
    type: 'event',
    seq: 1,
    body: {
        memoryReference: '0x1234',
        offset: 0,
        count: 4,
    },
});

const makeInvalidatedEvent = (): DebugProtocol.InvalidatedEvent => ({
    event: 'invalidated',
    type: 'event',
    seq: 1,
    body: {
        areas: ['variables'],
    },
});

const createController = (
    context: vscode.ExtensionContext = extensionContextFactory(),
    provider: ComponentViewerTreeDataProvider = treeDataProviderFactory()
): TestClass => new TestClass(
    context,
    provider as ComponentViewerTreeDataProvider
);

describe('ComponentViewerBase', () => {
    let context: vscode.ExtensionContext;
    let tracker: TrackerCallbacks;
    let provider: ComponentViewerTreeDataProvider;
    let controller: TestClass;

    beforeEach(async () => {
        jest.clearAllMocks();
        context = extensionContextFactory();
        provider = treeDataProviderFactory();
        tracker = trackerFactory();
        controller = createController(context, provider);
        asMockedFunction(readProjectViewerState).mockReturnValue(undefined);
        // Extend registered commands for test class.
        const defaultMockedCommands = await vscode.commands.getCommands();
        asMockedFunction(vscode.commands.getCommands).mockResolvedValue([
            ...defaultMockedCommands,
            'cmsis-debugger.testClass.open',
            'cmsis-debugger.testClass.focus',
        ]);
        (vscode.debug as unknown as { activeDebugSession?: unknown }).activeDebugSession = undefined;
        (vscode.debug as unknown as { activeStackItem?: unknown }).activeStackItem = undefined;
    });

    const makeGuiNode = (id: string, children: ScvdGuiInterface[] = []): ScvdGuiInterface => ({
        isLocked: false,
        isRootInstance: false,
        getGuiChildren: () => children,
        getGuiName: () => id,
        getGuiValue: () => undefined,
        getGuiId: () => id,
        hasGuiChildren: () => children.length > 0,
    });

    it('activates tree provider and registers tracker events', async () => {
        const activationResult = await controller.activate(tracker as unknown as GDBTargetDebugTracker);

        expect(activationResult).toBe(true);
        expect(vscode.window.registerWebviewViewProvider).toHaveBeenCalledWith('cmsis-debugger.testClass', expect.any(Object));
        expect(vscode.commands.registerCommand).toHaveBeenCalledWith('vscode-cmsis-debugger.testClass.lockComponent', expect.any(Function));
        expect(vscode.commands.registerCommand).toHaveBeenCalledWith('vscode-cmsis-debugger.testClass.unlockComponent', expect.any(Function));
        expect(vscode.commands.registerCommand).toHaveBeenCalledWith('vscode-cmsis-debugger.testClass.copy', expect.any(Function));
        expect(vscode.commands.registerCommand).toHaveBeenCalledWith('vscode-cmsis-debugger.testClass.copyRow', expect.any(Function));
        expect(vscode.commands.registerCommand).toHaveBeenCalledWith('vscode-cmsis-debugger.testClass.expandAll', expect.any(Function));
        expect(vscode.commands.registerCommand).toHaveBeenCalledWith('vscode-cmsis-debugger.testClass.collapseAll', expect.any(Function));
        expect(vscode.commands.registerCommand).toHaveBeenCalledWith('vscode-cmsis-debugger.testClass.filterTree', expect.any(Function));
        expect(vscode.commands.registerCommand).toHaveBeenCalledWith('vscode-cmsis-debugger.testClass.filterSuggestions', expect.any(Function));
        expect(vscode.commands.registerCommand).toHaveBeenCalledWith('vscode-cmsis-debugger.testClass.clearFilter', expect.any(Function));
        expect(vscode.commands.registerCommand).toHaveBeenCalledWith('vscode-cmsis-debugger.testClass.resetViewState', expect.any(Function));
        // 1 webview registration + 12 commands + 8 tracker disposables
        expect(context.subscriptions.length).toBe(21);
    });

    it('should fail to activate the test class tree data provider if view is not correctly loaded', async () => {
        // Clear test class commands to simulate view not correctly loaded.
        // Ensure to override the mock only once to not permanently change the global mock implementation for other tests.
        (vscode.commands.getCommands as jest.Mock).mockResolvedValueOnce([
            'cmsis-debugger.liveWatch.open',
            'cmsis-debugger.liveWatch.focus',
        ]);
        const activationResult = await controller.activate(tracker as unknown as GDBTargetDebugTracker);
        expect(activationResult).toBe(false);
    });

    it('skips reading scvd files when session or cbuild-run is missing', async () => {
        const readScvdFiles = getReadScvdFiles(controller);
        await readScvdFiles(tracker, undefined);

        const sessionNoReader: Session = {
            session: { id: 's1' },
            getCbuildRun: async () => undefined,
            getConfigStateKey: async () => 's1',
            getPname: async () => undefined,
            refreshTimer: { onRefresh: jest.fn() },
        };
        await readScvdFiles(tracker, sessionNoReader);

        const instances = (controller as unknown as { _instances: unknown[] })._instances;
        expect(instances).toEqual([]);
    });

    it('skips reading when no scvd files are listed', async () => {
        const session = debugSessionFactory('s1', []);
        const readScvdFiles = getReadScvdFiles(controller);

        await readScvdFiles(tracker, session);
        const instances = (controller as unknown as { _instances: unknown[] })._instances;
        expect(instances).toEqual([]);
    });

    it('reads scvd files when active session is set', async () => {
        const session = debugSessionFactory('s1', ['a.scvd', 'b.scvd']);
        (controller as unknown as { _activeSession?: Session })._activeSession = session;

        const readScvdFiles = getReadScvdFiles(controller);
        await readScvdFiles(tracker, session);

        const instances = (controller as unknown as { _instances: unknown[] })._instances;
        expect(instances.length).toBe(2);
        expect(instanceFactory).toHaveBeenCalledTimes(2);
    });

    it('sets svd path from debug configuration when reading scvd files', async () => {
        const session = debugSessionFactory('s1', ['a.scvd']);
        (session.session as unknown as { configuration: { definitionPath: string } }).configuration = {
            definitionPath: '/device.svd',
        };
        (controller as unknown as { _activeSession?: Session })._activeSession = session;

        const instance = instanceFactory();
        instanceFactory.mockImplementationOnce(() => instance);

        const readScvdFiles = getReadScvdFiles(controller);
        await readScvdFiles(tracker, session);

        expect(instance.setSvdPath).toHaveBeenCalledWith('/device.svd');
    });

    it('skips reading scvd files when no active session is set', async () => {
        const session = debugSessionFactory('s1', ['a.scvd']);
        const readScvdFiles = getReadScvdFiles(controller);

        await readScvdFiles(tracker, session);

        const instances = (controller as unknown as { _instances: unknown[] })._instances;
        expect(instances).toEqual([]);
    });

    it('logs and shows error when scvd read fails', async () => {
        const session = debugSessionFactory('s1', ['a.scvd']);
        (controller as unknown as { _activeSession?: Session })._activeSession = session;

        const readModelError = new Error('boom');
        const readModel = jest.fn().mockRejectedValue(readModelError);
        instanceFactory.mockImplementationOnce(() => ({
            readModel,
            update: jest.fn(),
            getGuiTree: jest.fn(() => []),
            updateActiveSession: jest.fn(),
            cancelExecution: jest.fn(),
            setSvdPath: jest.fn(),
            getInstanceKey: jest.fn<string | undefined, []>(() => undefined),
        }));
        const showErrorSpy = jest.spyOn(vscode.window, 'showErrorMessage').mockResolvedValue(undefined);
        const errorSpy = jest.spyOn(componentViewerLogger, 'error');

        const readScvdFiles = getReadScvdFiles(controller);
        await readScvdFiles(tracker, session);

        expect(readModel).toHaveBeenCalled();
        expect(errorSpy).toHaveBeenCalledWith(
            'Test Class: Failed to read SCVD file at a.scvd - boom'
        );
        expect(showErrorSpy).toHaveBeenCalledWith('Test Class: cannot read SCVD file at a.scvd');
        const instances = (controller as unknown as { _instances: unknown[] })._instances;
        expect(instances).toEqual([]);
    });

    it('returns undefined when cbuild run contains no scvd instances', async () => {
        const session = debugSessionFactory('s1', []);

        const readScvdFiles = jest.fn().mockResolvedValue(undefined);
        (controller as unknown as { readScvdFiles: typeof readScvdFiles }).readScvdFiles = readScvdFiles;

        const load = (controller as unknown as {
            loadScvdFiles: (s: Session, t: TrackerCallbacks) => Promise<void | undefined>;
        }).loadScvdFiles.bind(controller);

        const result = await load(session, tracker);
        expect(result).toBeUndefined();
        expect(readScvdFiles).toHaveBeenCalled();
        expect((controller as unknown as { _instances: unknown[] })._instances).toHaveLength(0);
    });

    it('handles tracker events and updates sessions', async () => {
        await controller.activate(tracker as unknown as GDBTargetDebugTracker);

        const session = debugSessionFactory('s1', ['a.scvd']);
        const otherSession = debugSessionFactory('s2', []);

        await tracker.callbacks.willStart?.(session);
        await tracker.callbacks.connected?.(session);

        const refreshCallback = (session.refreshTimer.onRefresh as jest.Mock).mock.calls[0]?.[0];
        expect(refreshCallback).toBeDefined();
        if (refreshCallback) {
            await refreshCallback(session);
        }

        await tracker.callbacks.connected?.(otherSession);
        expect(provider?.clear).not.toHaveBeenCalled();

        await tracker.callbacks.activeSession?.(session);
        await tracker.callbacks.activeSession?.(undefined);

        (controller as unknown as { _activeSession?: Session })._activeSession = session;
        await tracker.callbacks.stackTrace?.({ session });
        expect((controller as unknown as { _activeSession?: Session })._activeSession).toBe(session);

        await tracker.callbacks.memory?.({ session, event: makeMemoryEvent() });
        await tracker.callbacks.invalidated?.({ session, event: makeInvalidatedEvent() });


        (controller as unknown as { _activeSession?: Session })._activeSession = session;
        await tracker.callbacks.willStop?.(session);
        (controller as unknown as { _activeSession?: Session })._activeSession = otherSession;
        await tracker.callbacks.willStop?.(session);
    });

    it('does not reset instances when the same session reconnects', async () => {
        await controller.activate(tracker as unknown as GDBTargetDebugTracker);

        const session: Session = {
            session: { id: 's1', configuration: { name: 's1' } },
            getCbuildRun: async () => undefined,
            getConfigStateKey: async () => 's1',
            getPname: async () => undefined,
            refreshTimer: { onRefresh: jest.fn() },
        };
        (controller as unknown as { _activeSession?: Session })._activeSession = session;
        (controller as unknown as { _instances: unknown[] })._instances = [{ componentViewerInstance: instanceFactory(), lockState: false, sessionId: 's1', dirtyWhileLocked: false }];

        await tracker.callbacks.connected?.(session);

        expect(provider?.clear).not.toHaveBeenCalled();
        expect((controller as unknown as { _instances: unknown[] })._instances).toHaveLength(1);
    });

    it('clears all instances after all sessions stop', async () => {
        const sessionA = debugSessionFactory('s1', [], 'stopped');
        const sessionB = debugSessionFactory('s2', [], 'stopped');

        (controller as unknown as { _instances: unknown[] })._instances = [
            { componentViewerInstance: instanceFactory(), lockState: false, sessionId: 's1', dirtyWhileLocked: false },
            { componentViewerInstance: instanceFactory(), lockState: false, sessionId: 's2', dirtyWhileLocked: false },
        ];

        const handleOnWillStopSession = (controller as unknown as { handleOnWillStopSession: (s: Session) => Promise<void> }).handleOnWillStopSession.bind(controller);

        await handleOnWillStopSession(sessionA);
        expect((controller as unknown as { _instances: unknown[] })._instances).toHaveLength(1);

        await handleOnWillStopSession(sessionB);
        expect((controller as unknown as { _instances: unknown[] })._instances).toHaveLength(0);
    });

    it('updates instances on stack item change', async () => {
        const sessionA = debugSessionFactory('s1', [], 'stopped');

        (controller as unknown as { _activeSession?: Session })._activeSession = sessionA;

        const scheduleSpy = jest
            .spyOn(controller as unknown as { schedulePendingUpdate: (reason: UpdateReason) => void }, 'schedulePendingUpdate')
            .mockImplementation(() => undefined);

        const handleOnStackItemChanged = (controller as unknown as { handleOnStackItemChanged: (s: Session) => Promise<void> }).handleOnStackItemChanged.bind(controller);
        await handleOnStackItemChanged(sessionA);

        expect(scheduleSpy).toHaveBeenCalledWith('stackItemChanged');
        expect((controller as unknown as { _activeSession?: Session })._activeSession).toBe(sessionA);
    });

    it('updates instances on memory event', async () => {
        const sessionA = debugSessionFactory('s1', [], 'stopped');

        (controller as unknown as { _activeSession?: Session })._activeSession = sessionA;

        const scheduleSpy = jest
            .spyOn(controller as unknown as { schedulePendingUpdate: (reason: UpdateReason) => void }, 'schedulePendingUpdate')
            .mockImplementation(() => undefined);

        const handleOnMemoryEvent = (controller as unknown as { handleOnMemoryEvent: (s: Session) => Promise<void> }).handleOnMemoryEvent.bind(controller);
        await handleOnMemoryEvent(sessionA);

        expect(scheduleSpy).toHaveBeenCalledWith('memoryEvent');
    });

    it('updates instances on invalidated event', async () => {
        const sessionA = debugSessionFactory('s1', [], 'stopped');

        (controller as unknown as { _activeSession?: Session })._activeSession = sessionA;

        const scheduleSpy = jest
            .spyOn(controller as unknown as { schedulePendingUpdate: (reason: UpdateReason) => void }, 'schedulePendingUpdate')
            .mockImplementation(() => undefined);

        const handleOnInvalidated = (controller as unknown as { handleOnInvalidated: (s: Session) => Promise<void> }).handleOnInvalidated.bind(controller);
        await handleOnInvalidated(sessionA);

        expect(scheduleSpy).toHaveBeenCalledWith('invalidated');
    });

    it('does not update active session when stack item matches the active session', async () => {
        const sessionA = debugSessionFactory('s1');
        const updateSpy = jest.fn();

        (controller as unknown as { _activeSession?: Session })._activeSession = sessionA;
        (controller as unknown as { _instances: ComponentViewerInstancesWrapper[] })._instances = [
            {
                componentViewerInstance: { updateActiveSession: updateSpy } as unknown as ComponentViewerInstancesWrapper['componentViewerInstance'],
                lockState: false,
                sessionId: 's1',
                dirtyWhileLocked: false,
            },
        ];

        const handleOnStackItemChanged = (controller as unknown as { handleOnStackItemChanged: (s: Session) => Promise<void> }).handleOnStackItemChanged.bind(controller);
        await handleOnStackItemChanged(sessionA);

        expect(updateSpy).not.toHaveBeenCalled();
    });

    it('updates instances when active session and instances are present', async () => {
        const debugSpy = jest.spyOn(componentViewerLogger, 'debug');

        const updateInstances = getUpdateInstances(controller);

        (controller as unknown as { _activeSession?: Session | undefined })._activeSession = undefined;
        await updateInstances('stackTrace');
        expect(provider.clear).toHaveBeenCalledTimes(1);
        (provider.clear as jest.Mock).mockClear();

        (controller as unknown as { _activeSession?: Session | undefined })._activeSession = debugSessionFactory('s1', [], 'stopped');
        (controller as unknown as { _instances: unknown[] })._instances = [];
        await updateInstances('stackTrace');
        expect(provider.clear).not.toHaveBeenCalled();
        expect(provider.setRoots).not.toHaveBeenCalled();

        const rootA = makeGuiNode('rootA');
        const rootB = makeGuiNode('rootB');
        const instanceA = instanceFactory();
        instanceA.getGuiTree = jest.fn<ScvdGuiInterface[] | undefined, []>(() => [rootA]);
        const instanceB = instanceFactory();
        instanceB.getGuiTree = jest.fn<ScvdGuiInterface[] | undefined, []>(() => [rootB]);
        (controller as unknown as { _instances: unknown[] })._instances = [
            { componentViewerInstance: instanceA, lockState: false, sessionId: 's1', dirtyWhileLocked: false },
            { componentViewerInstance: instanceB, lockState: false, sessionId: 's1', dirtyWhileLocked: false },
        ];
        await updateInstances('stackTrace');
        expect(provider.setRoots).toHaveBeenCalledWith([rootA, rootB]);
        expect(instanceA.update).toHaveBeenCalled();
        expect(instanceB.update).toHaveBeenCalled();
        expect(rootA.isRootInstance).toBe(true);
        expect(rootB.isRootInstance).toBe(true);
        expect(debugSpy).toHaveBeenCalled();
    });

    it('skips gui tree updates when an instance returns no gui tree', async () => {
        const updateInstances = getUpdateInstances(controller);
        (controller as unknown as { _activeSession?: Session | undefined })._activeSession = debugSessionFactory('s1', [], 'stopped');
        const instance = instanceFactory();
        instance.getGuiTree = jest.fn<ScvdGuiInterface[] | undefined, []>(() => undefined);
        (controller as unknown as { _instances: unknown[] })._instances = [
            { componentViewerInstance: instance, lockState: false, sessionId: 's1', dirtyWhileLocked: false },
        ];

        await updateInstances('stackTrace');
        expect(provider.setRoots).toHaveBeenCalledWith([]);
    });

    it('updates only instances for the active session', async () => {
        const sessionA = debugSessionFactory('s1', [], 'stopped');
        (controller as unknown as { _activeSession?: Session | undefined })._activeSession = sessionA;

        const rootA = { ...makeGuiNode('rootA'), clear: jest.fn() } as ScvdGuiInterface & { clear: jest.Mock };
        const rootB = { ...makeGuiNode('rootB'), clear: jest.fn() } as ScvdGuiInterface & { clear: jest.Mock };
        const rootOther = { ...makeGuiNode('rootOther'), clear: jest.fn() } as ScvdGuiInterface & { clear: jest.Mock };

        const instanceA = instanceFactory();
        instanceA.getGuiTree = jest.fn<ScvdGuiInterface[] | undefined, []>(() => [rootA]);
        const instanceB = instanceFactory();
        instanceB.getGuiTree = jest.fn<ScvdGuiInterface[] | undefined, []>(() => [rootB]);
        const instanceOther = instanceFactory();
        instanceOther.getGuiTree = jest.fn<ScvdGuiInterface[] | undefined, []>(() => [rootOther]);

        (controller as unknown as { _instances: ComponentViewerInstancesWrapper[] })._instances = [
            { componentViewerInstance: instanceA as unknown as ComponentViewerInstancesWrapper['componentViewerInstance'], lockState: false, sessionId: 's1', dirtyWhileLocked: false },
            { componentViewerInstance: instanceB as unknown as ComponentViewerInstancesWrapper['componentViewerInstance'], lockState: false, sessionId: 's1', dirtyWhileLocked: false },
            { componentViewerInstance: instanceOther as unknown as ComponentViewerInstancesWrapper['componentViewerInstance'], lockState: false, sessionId: 's2', dirtyWhileLocked: false },
        ];

        const updateInstances = getUpdateInstances(controller);
        await updateInstances('stackTrace');

        expect(instanceA.update).toHaveBeenCalled();
        expect(instanceB.update).toHaveBeenCalled();
        expect(instanceOther.update).not.toHaveBeenCalled();
        expect(provider.setRoots).toHaveBeenCalledWith([rootA, rootB]);
    });

    it('skips updating a locked instance and marks root as locked', async () => {
        (controller as unknown as { _activeSession?: Session | undefined })._activeSession = debugSessionFactory('s1', [], 'stopped');

        const rootUnlocked = makeGuiNode('u');
        const rootLocked = makeGuiNode('l');

        const unlockedInstance = instanceFactory();
        unlockedInstance.getGuiTree = jest.fn<ScvdGuiInterface[] | undefined, []>(() => [rootUnlocked]);
        const lockedInstance = instanceFactory();
        lockedInstance.getGuiTree = jest.fn<ScvdGuiInterface[] | undefined, []>(() => [rootLocked]);

        (controller as unknown as { _instances: unknown[] })._instances = [
            { componentViewerInstance: unlockedInstance, lockState: false, sessionId: 's1', dirtyWhileLocked: false },
            { componentViewerInstance: lockedInstance, lockState: true, sessionId: 's1', dirtyWhileLocked: false },
        ];

        const updateInstances = getUpdateInstances(controller);
        await updateInstances('stackTrace');

        expect(unlockedInstance.update).toHaveBeenCalled();
        expect(lockedInstance.update).not.toHaveBeenCalled();
        expect((controller as unknown as { _instances: Array<{ dirtyWhileLocked: boolean }> })._instances[1].dirtyWhileLocked).toBe(true);
        expect(rootLocked.isLocked).toBe(true);
        expect(rootUnlocked.isLocked).toBe(false);
        expect(rootUnlocked.isRootInstance).toBe(true);
        expect(rootLocked.isRootInstance).toBe(true);
    });

    it('updates the lock-bearing last output of a multi-output instance', () => {
        const first = makeGuiNode('s1/file/L1:StatementOut');
        const root = makeGuiNode('s1/file/L2:StatementOut', [makeGuiNode('child')]);
        const inst = instanceFactory();
        inst.getGuiTree = jest.fn<ScvdGuiInterface[] | undefined, []>(() => [first, root]);

        (controller as unknown as { _instances: unknown[] })._instances = [{ componentViewerInstance: inst, lockState: false, sessionId: 's1', dirtyWhileLocked: false }];

        inst.getInstanceKey.mockReturnValue('s1/file');
        const toggle = () => controller.lockRow(root.getGuiId()!);
        toggle();
        expect((controller as unknown as { _instances: Array<{ lockState: boolean }> })._instances[0].lockState).toBe(true);
        expect(root.isLocked).toBe(true);
        expect(first.isLocked).toBe(false);
        expect(provider?.refresh).toHaveBeenCalled();

        toggle();
        expect((controller as unknown as { _instances: Array<{ lockState: boolean }> })._instances[0].lockState).toBe(false);
        expect(root.isLocked).toBe(false);
    });

    it('toggles lock state when lock command receives a webview row id context argument', async () => {
        await controller.activate(tracker as unknown as GDBTargetDebugTracker);
        const root = makeGuiNode('root', [makeGuiNode('child')]);
        const inst = instanceFactory();
        inst.getGuiTree = jest.fn<ScvdGuiInterface[] | undefined, []>(() => [root]);
        inst.getInstanceKey.mockReturnValue(root.getGuiId());
        (provider.getChildren as jest.MockedFunction<typeof provider.getChildren>).mockReturnValue([root]);

        (controller as unknown as { _instances: unknown[] })._instances = [{ componentViewerInstance: inst, lockState: false, sessionId: 's1', dirtyWhileLocked: false }];

        const registerCommandMock = asMockedFunction(vscode.commands.registerCommand);
        const lockHandler = registerCommandMock.mock.calls.find(([command]) => command === 'vscode-cmsis-debugger.testClass.lockComponent')?.[1] as
            | ((context: { rowId: string }) => Promise<void> | void)
            | undefined;
        expect(lockHandler).toBeDefined();

        await lockHandler?.({ rowId: root.getGuiId()! });
        expect((controller as unknown as { _instances: Array<{ lockState: boolean }> })._instances[0].lockState).toBe(true);
        expect(root.isLocked).toBe(true);
    });

    it('copies webview context text to clipboard', async () => {
        await controller.activate(tracker as unknown as GDBTargetDebugTracker);

        const registerCommandMock = asMockedFunction(vscode.commands.registerCommand);
        const copyHandler = registerCommandMock.mock.calls.find(([command]) => command === 'vscode-cmsis-debugger.testClass.copy')?.[1] as
            | ((context: { copyText: string }) => Promise<void> | void)
            | undefined;
        const copyRowHandler = registerCommandMock.mock.calls.find(([command]) => command === 'vscode-cmsis-debugger.testClass.copyRow')?.[1] as
            | ((context: { copyRowText: string }) => Promise<void> | void)
            | undefined;
        expect(copyHandler).toBeDefined();
        expect(copyRowHandler).toBeDefined();

        await copyHandler?.({ copyText: 'Thread 1' });
        expect(vscode.env.clipboard.writeText).toHaveBeenCalledWith('Thread 1');

        await copyRowHandler?.({ copyRowText: 'Thread 1\tRunning' });
        expect(vscode.env.clipboard.writeText).toHaveBeenCalledWith('Thread 1\tRunning');
    });

    it('schedules an update when unlocking a locked instance', () => {
        (controller as unknown as { _componentViewerTreeDataProvider: typeof provider })._componentViewerTreeDataProvider = provider;

        const root = makeGuiNode('root');
        const inst = instanceFactory();
        inst.getGuiTree = jest.fn<ScvdGuiInterface[] | undefined, []>(() => [root]);

        (controller as unknown as { _instances: unknown[] })._instances = [{ componentViewerInstance: inst, lockState: true, sessionId: 's1', dirtyWhileLocked: true }];

        const scheduleSpy = jest
            .spyOn(controller as unknown as { schedulePendingUpdate: (reason: UpdateReason) => void }, 'schedulePendingUpdate')
            .mockImplementation(() => undefined);

        inst.getInstanceKey.mockReturnValue('root');
        const toggle = () => controller.lockRow('root/out');
        toggle();

        expect(scheduleSpy).toHaveBeenCalledWith('unlockingInstance');
        expect((controller as unknown as { _instances: Array<{ dirtyWhileLocked: boolean }> })._instances[0].dirtyWhileLocked).toBe(false);
    });

    it('does not schedule an update when locking an unlocked instance', () => {
        (controller as unknown as { _componentViewerTreeDataProvider: typeof provider })._componentViewerTreeDataProvider = provider;

        const root = makeGuiNode('root');
        const inst = instanceFactory();
        inst.getGuiTree = jest.fn<ScvdGuiInterface[] | undefined, []>(() => [root]);

        (controller as unknown as { _instances: unknown[] })._instances = [{ componentViewerInstance: inst, lockState: false, sessionId: 's1', dirtyWhileLocked: false }];

        const scheduleSpy = jest
            .spyOn(controller as unknown as { schedulePendingUpdate: (reason: UpdateReason) => void }, 'schedulePendingUpdate')
            .mockImplementation(() => undefined);

        inst.getInstanceKey.mockReturnValue('root');
        const toggle = () => controller.lockRow('root/out');
        toggle();

        expect(scheduleSpy).not.toHaveBeenCalled();
    });

    it('toggles periodic updates via commands', async () => {
        await controller.activate(tracker as unknown as GDBTargetDebugTracker);

        const registerCommandMock = asMockedFunction(vscode.commands.registerCommand);
        const enableHandler = registerCommandMock.mock.calls.find(([command]) => command === 'vscode-cmsis-debugger.testClass.enablePeriodicUpdate')?.[1] as
            | (() => Promise<void> | void)
            | undefined;
        const disableHandler = registerCommandMock.mock.calls.find(([command]) => command === 'vscode-cmsis-debugger.testClass.disablePeriodicUpdate')?.[1] as
            | (() => Promise<void> | void)
            | undefined;

        expect(enableHandler).toBeDefined();
        expect(disableHandler).toBeDefined();

        await enableHandler?.();
        expect((controller as unknown as { _refreshTimerEnabled: boolean })._refreshTimerEnabled).toBe(true);
        expect(componentViewerLogger.info).toHaveBeenCalledWith('Test Class: Auto refresh enabled');

        await disableHandler?.();
        expect((controller as unknown as { _refreshTimerEnabled: boolean })._refreshTimerEnabled).toBe(false);
        expect(componentViewerLogger.info).toHaveBeenCalledWith('Test Class: Auto refresh disabled');
    });

    it('previews text filters on every edit', async () => {
        await controller.activate(tracker as unknown as GDBTargetDebugTracker);

        const registerCommandMock = asMockedFunction(vscode.commands.registerCommand);
        const filterHandler = registerCommandMock.mock.calls.find(([command]) => command === 'vscode-cmsis-debugger.testClass.filterTree')?.[1] as
            | (() => void)
            | undefined;
        expect(filterHandler).toBeDefined();

        filterHandler?.();
        const createInputBoxMock = asMockedFunction(vscode.window.createInputBox);
        expect(createInputBoxMock).toHaveBeenCalledTimes(1);
        const inputBox = createInputBoxMock.mock.results[0]?.value;
        expect(inputBox).toBeDefined();
        expect(inputBox.show).toHaveBeenCalled();

        const onChangeHandler = inputBox._handlers.onDidChangeValue[0];
        inputBox.value = 'abc';
        onChangeHandler('abc');
        expect(provider.setFilter).toHaveBeenCalledWith({ kind: 'text', text: 'abc' });
        expect(vscode.commands.executeCommand).toHaveBeenCalledWith('setContext', 'testClass.filterActive', true);

        jest.clearAllMocks();
        inputBox.value = 'ab';
        onChangeHandler('ab');
        expect(provider.setFilter).toHaveBeenCalledWith({ kind: 'text', text: 'ab' });

        // Simulate clearing the input — should clear filter
        jest.clearAllMocks();
        inputBox.value = '';
        onChangeHandler('');
        expect(provider.setFilter).toHaveBeenCalledWith(undefined);
        expect(vscode.commands.executeCommand).toHaveBeenCalledWith('setContext', 'testClass.filterActive', false);
    });

    it('persists no preview while the filter dialog is being edited', async () => {
        jest.useFakeTimers();
        try {
            const saveSpy = jest.spyOn(controller as unknown as { saveCurrentState: () => Promise<void> }, 'saveCurrentState').mockResolvedValue(undefined);
            await controller.activate(tracker as unknown as GDBTargetDebugTracker);
            const registerCommandMock = asMockedFunction(vscode.commands.registerCommand);
            const filterHandler = registerCommandMock.mock.calls.find(([command]) => command === 'vscode-cmsis-debugger.testClass.filterTree')?.[1] as
                | (() => void)
                | undefined;
            filterHandler?.();
            const inputBox = asMockedFunction(vscode.window.createInputBox).mock.results[0]?.value;
            const onChangeHandler = inputBox._handlers.onDidChangeValue[0];
            onChangeHandler('abc');
            expect(saveSpy).not.toHaveBeenCalled();

            jest.advanceTimersByTime(1000);
            expect(saveSpy).not.toHaveBeenCalled();
        } finally {
            jest.useRealTimers();
        }
    });

    it('filterTree command applies filter on Enter regardless of length', async () => {
        await controller.activate(tracker as unknown as GDBTargetDebugTracker);

        const registerCommandMock = asMockedFunction(vscode.commands.registerCommand);
        const filterHandler = registerCommandMock.mock.calls.find(([command]) => command === 'vscode-cmsis-debugger.testClass.filterTree')?.[1] as
            | (() => void)
            | undefined;
        filterHandler?.();
        const inputBox = asMockedFunction(vscode.window.createInputBox).mock.results[0]?.value;
        const onAcceptHandler = inputBox._handlers.onDidAccept[0];

        inputBox.value = 'ab';
        onAcceptHandler();
        expect(provider.setFilter).toHaveBeenCalledWith({ kind: 'text', text: 'ab' });
        expect(inputBox.hide).toHaveBeenCalled();
    });

    it('filterTree command clears filter on Enter with empty value', async () => {
        await controller.activate(tracker as unknown as GDBTargetDebugTracker);

        const registerCommandMock = asMockedFunction(vscode.commands.registerCommand);
        const filterHandler = registerCommandMock.mock.calls.find(([command]) => command === 'vscode-cmsis-debugger.testClass.filterTree')?.[1] as
            | (() => void)
            | undefined;
        filterHandler?.();
        const inputBox = asMockedFunction(vscode.window.createInputBox).mock.results[0]?.value;
        const onAcceptHandler = inputBox._handlers.onDidAccept[0];

        inputBox.value = '';
        onAcceptHandler();
        expect(provider.setFilter).toHaveBeenCalledWith(undefined);
        expect(inputBox.hide).toHaveBeenCalled();
    });

    it('filterTree command disposes input box on hide', async () => {
        await controller.activate(tracker as unknown as GDBTargetDebugTracker);

        const registerCommandMock = asMockedFunction(vscode.commands.registerCommand);
        const filterHandler = registerCommandMock.mock.calls.find(([command]) => command === 'vscode-cmsis-debugger.testClass.filterTree')?.[1] as
            | (() => void)
            | undefined;
        filterHandler?.();
        const inputBox = asMockedFunction(vscode.window.createInputBox).mock.results[0]?.value;
        const onHideHandler = inputBox._handlers.onDidHide[0];

        onHideHandler();
        expect(inputBox.dispose).toHaveBeenCalled();
    });

    it('enters label and value in the same filter input and preserves the text draft', () => {
        const filterTree = (controller as unknown as { handleFilterTree: () => void }).handleFilterTree.bind(controller);
        filterTree();
        const input = asMockedFunction(vscode.window.createInputBox).mock.results[0]?.value;
        const [triggerButton] = input._handlers.onDidTriggerButton;
        const [accept] = input._handlers.onDidAccept;
        expect(input.buttons[0].tooltip).toBe('Switch to Label and Value Filter');
        input.value = 'En 1';
        triggerButton(input.buttons[0]);
        expect(input.valueSelection).toEqual([0, 0]);
        expect(input.buttons[0].tooltip).toBe('Switch to Text Filter');
        expect(input.value).toBe('');

        input.value = 'Status';
        accept();
        expect(input.hide).not.toHaveBeenCalled();
        expect(input.buttons[1].tooltip).toBe('Switch to Text Filter');
        input.value = 'Mode = A';
        triggerButton(vscode.QuickInputButtons.Back);
        expect(input.valueSelection).toEqual([6, 6]);
        expect(input.value).toBe('Status');
        expect(input.buttons[0].tooltip).toBe('Switch to Text Filter');
        triggerButton(input.buttons[0]);
        expect(input.valueSelection).toEqual([4, 4]);
        expect(input.buttons[0].tooltip).toBe('Switch to Label and Value Filter');
        expect(input.value).toBe('En 1');

        triggerButton(input.buttons[0]);
        accept();
        expect(input.value).toBe('Mode = A');
        accept();
        expect(provider.setFilter).toHaveBeenCalledWith({ kind: 'field', label: 'Status', value: 'Mode = A' });
        expect(input.hide).toHaveBeenCalledTimes(1);
    });

    function openFilterTree() {
        const command = jest.mocked(vscode.commands.registerCommand).mock.calls
            .find(([id]) => id === 'vscode-cmsis-debugger.testClass.filterTree');
        expect(command).toBeDefined();
        command?.[1]();
        return asMockedFunction(vscode.window.createInputBox).mock.results.at(-1)?.value;
    }

    describe('editing an active field filter', () => {
        const field = { kind: 'field', label: 'Pending', value: '1' } as const;
        const pending = { ...makeGuiNode('Pending'), getGuiValue: () => '1' };
        const dma = makeGuiNode('DMA');

        beforeEach(async () => {
            provider = new ComponentViewerTreeDataProvider();
            controller = createController(context, provider);
            await controller.activate(tracker as unknown as GDBTargetDebugTracker);
            provider.setRoots([pending, dma]);
            provider.setFilter(field);
        });

        it('reopens both field steps and replaces the field with the confirmed text', () => {
            const input = openFilterTree();
            expect(input.buttons[0].toggle.checked).toBe(true);
            expect(input.value).toBe('Pending');
            input._handlers.onDidAccept[0]();
            expect(input.value).toBe('1');
            input._handlers.onDidTriggerButton[0](input.buttons[1]);
            expect(input.value).toBe('');
            input.value = 'DMA';
            input._handlers.onDidChangeValue[0](input.value);
            expect(provider.filter).toEqual(field);
            expect(provider.getChildren()).toEqual([pending]);

            input._handlers.onDidAccept[0]();
            input._handlers.onDidHide[0]();
            expect(provider.filter).toEqual({ kind: 'text', text: 'DMA' });
            expect(provider.getChildren()).toEqual([dma]);
            const reopened = openFilterTree();
            expect(reopened.buttons[0].toggle.checked).toBe(false);
            expect(reopened.value).toBe('DMA');
        });

        it('keeps the original field when the text draft is cancelled', () => {
            const input = openFilterTree();
            input._handlers.onDidTriggerButton[0](input.buttons[0]);
            input.value = 'DMA';
            input._handlers.onDidChangeValue[0](input.value);
            input._handlers.onDidHide[0]();
            expect(provider.filter).toEqual(field);
            expect(openFilterTree().value).toBe('Pending');
        });

        it('clears the field when an empty text draft is confirmed', () => {
            const input = openFilterTree();
            input._handlers.onDidTriggerButton[0](input.buttons[0]);
            expect(provider.filter).toEqual(field);
            input._handlers.onDidAccept[0]();
            expect(provider.filter).toBeUndefined();
            expect(provider.getChildren()).toEqual([pending, dma]);
        });
    });

    it.each([false, true])('Escape preserves filtered branch states (with live edits: %s)', async edit => {
        provider = new ComponentViewerTreeDataProvider();
        controller = createController(context, provider);
        const branch = makeGuiNode('branch', [makeGuiNode('match1'), makeGuiNode('other')]);
        const closed = makeGuiNode('closed', [makeGuiNode('match2')]);
        provider.setRoots([branch, closed]);
        provider.setFilter({ kind: 'text', text: 'match' });
        provider.toggleById('branch');
        provider.toggleById('closed'); // Show all
        provider.toggleById('closed'); // Close
        await controller.activate(tracker as unknown as GDBTargetDebugTracker);

        const inputBox = openFilterTree();
        const onChangeHandler = inputBox._handlers.onDidChangeValue[0];
        const onHideHandler = inputBox._handlers.onDidHide[0];

        if (edit) {
            onChangeHandler('');
            onChangeHandler('other');
            expect(provider.filter).toEqual({ kind: 'text', text: 'other' });
        }

        onHideHandler();

        expect(provider.filter).toEqual({ kind: 'text', text: 'match' });
        expect(provider.isShowingAllChildrenDuringFilter(branch)).toBe(true);
        expect(provider.isExpanded(closed)).toBe(false);
        provider.setFilter(undefined);
        expect(provider.isExpanded(branch)).toBe(false);
    });

    async function openFilterSuggestions(row: ScvdGuiInterface): Promise<void> {
        await controller.activate(tracker as unknown as GDBTargetDebugTracker);
        const menu = jest.spyOn(ComponentViewerWebviewProvider.prototype, 'takeMenu').mockImplementation((invocation, id) =>
            invocation === 'clicked' && id === row.getGuiId() ? row : undefined);
        const handler = jest.mocked(vscode.commands.registerCommand).mock.calls
            .find(([command]) => command === 'vscode-cmsis-debugger.testClass.filterSuggestions')?.[1];
        try {
            await handler?.({ rowId: row.getGuiId(), invocation: 'clicked' });
        } finally {
            menu.mockRestore();
        }
    }

    it('shows native separators for the clicked row and its children in the filter picker', async () => {
        const child = { ...makeGuiNode('Enable'), getGuiValue: () => '1' };
        const row = { ...makeGuiNode('IRQ', [child]), getGuiValue: () => 'En 1' };
        await openFilterSuggestions(row);

        expect(vscode.window.showQuickPick).toHaveBeenCalledWith([
            { label: 'Selected Row Values', kind: vscode.QuickPickItemKind.Separator },
            expect.objectContaining({ label: 'En 1' }),
            { label: 'Children', kind: vscode.QuickPickItemKind.Separator },
            expect.objectContaining({ label: 'Enable = 1' }),
        ], expect.anything());
    });

    it('opens the full picker on request and prefills a field from beyond the 15-child preview', async () => {
        const fields = Array.from({ length: 16 }, (_, index) => ({
            ...makeGuiNode('Field ' + index), getGuiValue: () => String(index),
        }));
        const pick = jest.mocked(vscode.window.showQuickPick);
        pick.mockImplementationOnce(async items => {
            const preview = await items;
            expect(preview.filter(item => 'filter' in item)).toHaveLength(15);
            expect(preview.some(item => item.label === 'Field 15 = 15')).toBe(false);
            return preview.find(item => item.label === 'Search all child suggestions…');
        }).mockImplementationOnce(async items => (await items).find(item => item.label === 'Field 15 = 15'));

        await openFilterSuggestions(makeGuiNode('IRQ', fields));
        expect(pick).toHaveBeenCalledTimes(2);
        const input = asMockedFunction(vscode.window.createInputBox).mock.results[0].value;
        expect(input.value).toBe('Field 15');
        input._handlers.onDidAccept[0]();
        expect(input.value).toBe('15');
        expect(provider.setFilter).not.toHaveBeenCalled();
        input._handlers.onDidAccept[0]();
        expect(provider.setFilter).toHaveBeenCalledWith({ kind: 'field', label: 'Field 15', value: '15' });
    });

    async function selectFilterSuggestion(label: string): Promise<void> {
        const child = { ...makeGuiNode('Status'), getGuiValue: () => 'Mode = A' };
        const row = { ...makeGuiNode('IRQ', [child]), getGuiValue: () => 'En 1' };
        jest.mocked(vscode.window.showQuickPick).mockImplementationOnce(async items =>
            (await items).find(item => item.label === label));
        await openFilterSuggestions(row);
    }

    it('edits a suggested text filter and applies it only on Enter', async () => {
        await selectFilterSuggestion('En 1');
        const input = asMockedFunction(vscode.window.createInputBox).mock.results[0].value;
        expect(input.value).toBe('En 1');
        input.value = 'En 0';
        input._handlers.onDidChangeValue[0](input.value);
        expect(provider.setFilter).not.toHaveBeenCalled();
        input._handlers.onDidAccept[0]();
        expect(provider.setFilter).toHaveBeenCalledWith({ kind: 'text', text: 'En 0' });
    });

    it('prefills the label and then the literal value before applying the edited field filter', async () => {
        await selectFilterSuggestion('Status = Mode = A');
        const input = asMockedFunction(vscode.window.createInputBox).mock.results[0].value;
        expect(input.buttons[0].toggle.checked).toBe(true);
        expect(input.title).toBe('Filter Tree — Label');
        expect(input.step).toBe(1);
        expect(input.totalSteps).toBe(2);
        expect(input.value).toBe('Status');
        input.value = 'State';
        input._handlers.onDidAccept[0]();
        expect(input.value).toBe('Mode = A');
        expect(input.title).toBe('Filter Tree — Value');
        expect(input.step).toBe(2);
        expect(provider.setFilter).not.toHaveBeenCalled();
        input.value = 'Mode = B';
        input._handlers.onDidAccept[0]();
        expect(provider.setFilter).toHaveBeenCalledWith({ kind: 'field', label: 'State', value: 'Mode = B' });
    });

    it.each(['En 1', 'Status = Mode = A'])('discards the suggestion %s on Escape', async label => {
        await selectFilterSuggestion(label);
        const input = asMockedFunction(vscode.window.createInputBox).mock.results[0].value;
        input._handlers.onDidHide[0]();
        expect(provider.setFilter).not.toHaveBeenCalled();
        expect(input.dispose).toHaveBeenCalled();
    });

    it('clearFilter command clears filter and resets context', async () => {
        await controller.activate(tracker as unknown as GDBTargetDebugTracker);

        const registerCommandMock = asMockedFunction(vscode.commands.registerCommand);
        const clearHandler = registerCommandMock.mock.calls.find(([command]) => command === 'vscode-cmsis-debugger.testClass.clearFilter')?.[1] as
            | (() => Promise<void> | void)
            | undefined;
        expect(clearHandler).toBeDefined();

        await clearHandler?.();
        expect(provider.setFilter).toHaveBeenCalledWith(undefined);
        expect(componentViewerLogger.info).toHaveBeenCalledWith('Test Class: Filter cleared');
        expect(vscode.commands.executeCommand).toHaveBeenCalledWith('setContext', 'testClass.filterActive', false);
    });

    it('invokes unlock handler and skips lock when no matching instance exists', async () => {
        await controller.activate(tracker as unknown as GDBTargetDebugTracker);

        const registerCommandMock = asMockedFunction(vscode.commands.registerCommand);
        const unlockHandler = registerCommandMock.mock.calls.find(([command]) => command === 'vscode-cmsis-debugger.testClass.unlockComponent')?.[1] as
            | ((node: ScvdGuiInterface) => Promise<void> | void)
            | undefined;

        expect(unlockHandler).toBeDefined();
        const root = makeGuiNode('root');
        await unlockHandler?.(root);
    });

    it('returns early when gui tree disappears after toggling lock', () => {
        const inst = instanceFactory();
        inst.getGuiTree.mockReturnValue(undefined);
        (controller as unknown as { _instances: unknown[] })._instances = [{ componentViewerInstance: inst, lockState: false, sessionId: 's1', dirtyWhileLocked: false }];

        inst.getInstanceKey.mockReturnValue('root');
        const toggle = () => controller.lockRow('root/out');
        toggle();

        expect(provider.refresh).not.toHaveBeenCalled();
    });

    it('runs a debounced update when scheduling multiple times', async () => {
        jest.useFakeTimers();
        const runUpdate = jest
            .spyOn(controller as unknown as { runUpdate: (reason: UpdateReason) => Promise<void> }, 'runUpdate')
            .mockResolvedValue(undefined);
        const schedulePendingUpdate = getSchedulePendingUpdate(controller);

        schedulePendingUpdate('stackTrace');
        schedulePendingUpdate('stackTrace');
        expect(runUpdate).not.toHaveBeenCalled();

        jest.advanceTimersByTime(200);
        expect(runUpdate).toHaveBeenCalledTimes(1);
        jest.useRealTimers();
    });

    it('does nothing when an update is already running', async () => {
        (controller as unknown as { _runningUpdate: boolean })._runningUpdate = true;
        const updateInstances = jest.spyOn(controller as unknown as { updateInstances: (reason: UpdateReason) => Promise<void> }, 'updateInstances');
        const runUpdate = getRunUpdate(controller);

        await runUpdate('stackTrace');

        expect(updateInstances).not.toHaveBeenCalled();
    });

    it('runs update immediately when idle', async () => {
        (controller as unknown as { _pendingUpdate: boolean })._pendingUpdate = true;
        (controller as unknown as { _runningUpdate: boolean })._runningUpdate = false;
        const updateInstances = jest
            .spyOn(controller as unknown as { updateInstances: (reason: UpdateReason) => Promise<void> }, 'updateInstances')
            .mockResolvedValue(undefined);
        const runUpdate = getRunUpdate(controller);

        await runUpdate('stackTrace');
        expect(updateInstances).toHaveBeenCalledWith('stackTrace');
    });

    it('swallows errors during a coalescing update', async () => {
        (controller as unknown as { _pendingUpdate: boolean })._pendingUpdate = true;
        (controller as unknown as { _runningUpdate: boolean })._runningUpdate = false;
        const updateInstances = jest.spyOn(controller as unknown as { updateInstances: (reason: UpdateReason) => Promise<void> }, 'updateInstances')
            .mockRejectedValue(new Error('fail'));
        const runUpdate = getRunUpdate(controller);

        await expect(runUpdate('stackTrace')).resolves.toBeUndefined();
        expect(updateInstances).toHaveBeenCalledWith('stackTrace');
        // Clears running state after runUpdate completes
        expect((controller as unknown as { _runningUpdate: boolean })._runningUpdate).toBe(false);
    });

    it('shouldUpdateInstances returns false when no instances', () => {
        const session = debugSessionFactory('s1', [], 'stopped');

        (controller as unknown as { _instances: ComponentViewerInstancesWrapper[] })._instances = [];

        const shouldUpdateInstances = (controller as unknown as { shouldUpdateInstances: (s: Session) => boolean }).shouldUpdateInstances.bind(controller);
        expect(shouldUpdateInstances(session)).toBe(false);
    });

    it('shouldUpdateInstances returns false when target state is unknown', () => {
        const session = debugSessionFactory('s1', [], 'unknown');

        (controller as unknown as { _instances: ComponentViewerInstancesWrapper[] })._instances = [
            { componentViewerInstance: instanceFactory() as unknown as ComponentViewerInstancesWrapper['componentViewerInstance'], lockState: false, sessionId: 's1', dirtyWhileLocked: false },
        ];

        const shouldUpdateInstances = (controller as unknown as { shouldUpdateInstances: (s: Session) => boolean }).shouldUpdateInstances.bind(controller);
        expect(shouldUpdateInstances(session)).toBe(false);
    });

    it('shouldUpdateInstances returns false when running and refresh disabled', () => {
        const session = debugSessionFactory('s1', [], 'running');
        (session as unknown as { canAccessWhileRunning: boolean }).canAccessWhileRunning = true;

        (controller as unknown as { _instances: ComponentViewerInstancesWrapper[] })._instances = [
            { componentViewerInstance: instanceFactory() as unknown as ComponentViewerInstancesWrapper['componentViewerInstance'], lockState: false, sessionId: 's1', dirtyWhileLocked: false },
        ];
        (controller as unknown as { _refreshTimerEnabled: boolean })._refreshTimerEnabled = false;

        const shouldUpdateInstances = (controller as unknown as { shouldUpdateInstances: (s: Session) => boolean }).shouldUpdateInstances.bind(controller);
        expect(shouldUpdateInstances(session)).toBe(false);
    });

    it('shouldUpdateInstances returns false when running without access', () => {
        const session = debugSessionFactory('s1', [], 'running');
        (session as unknown as { canAccessWhileRunning: boolean }).canAccessWhileRunning = false;

        (controller as unknown as { _instances: ComponentViewerInstancesWrapper[] })._instances = [
            { componentViewerInstance: instanceFactory() as unknown as ComponentViewerInstancesWrapper['componentViewerInstance'], lockState: false, sessionId: 's1', dirtyWhileLocked: false },
        ];
        (controller as unknown as { _refreshTimerEnabled: boolean })._refreshTimerEnabled = true;

        const shouldUpdateInstances = (controller as unknown as { shouldUpdateInstances: (s: Session) => boolean }).shouldUpdateInstances.bind(controller);
        expect(shouldUpdateInstances(session)).toBe(false);
    });

    it('shouldUpdateInstances returns true when running with refresh and access', () => {
        const session = debugSessionFactory('s1', [], 'running');
        (session as unknown as { canAccessWhileRunning: boolean }).canAccessWhileRunning = true;

        (controller as unknown as { _instances: ComponentViewerInstancesWrapper[] })._instances = [
            { componentViewerInstance: instanceFactory() as unknown as ComponentViewerInstancesWrapper['componentViewerInstance'], lockState: false, sessionId: 's1', dirtyWhileLocked: false },
        ];
        (controller as unknown as { _refreshTimerEnabled: boolean })._refreshTimerEnabled = true;

        const shouldUpdateInstances = (controller as unknown as { shouldUpdateInstances: (s: Session) => boolean }).shouldUpdateInstances.bind(controller);
        expect(shouldUpdateInstances(session)).toBe(true);
    });

    it('shouldUpdateInstances returns true when stopped', () => {
        const session = debugSessionFactory('s1', [], 'stopped');

        (controller as unknown as { _instances: ComponentViewerInstancesWrapper[] })._instances = [
            { componentViewerInstance: instanceFactory() as unknown as ComponentViewerInstancesWrapper['componentViewerInstance'], lockState: false, sessionId: 's1', dirtyWhileLocked: false },
        ];

        const shouldUpdateInstances = (controller as unknown as { shouldUpdateInstances: (s: Session) => boolean }).shouldUpdateInstances.bind(controller);
        expect(shouldUpdateInstances(session)).toBe(true);
    });

    it('silently skips periodic refresh if event comes for session not in front', async () => {
        await controller.activate(tracker as unknown as GDBTargetDebugTracker);

        // Set up two sessions
        const sessionFront = debugSessionFactory('s1', [], 'running');
        const sessionOther = debugSessionFactory('s2', [], 'running');
        (sessionFront as unknown as { canAccessWhileRunning: boolean }).canAccessWhileRunning = true;
        (sessionOther as unknown as { canAccessWhileRunning: boolean }).canAccessWhileRunning = true;

        //Set up spy on schedulePendingUpdate to verify whether updates are scheduled from the refresh callbacks
        const schedulePendingUpdateSpy = jest.spyOn((controller as unknown as { schedulePendingUpdate: (reason: UpdateReason) => void }), 'schedulePendingUpdate');

        // Capture refresh callbacks for both sessions to fire refreshs manually in the test
        let sessionFrontRefreshCallback: OnRefreshCallback;
        let sessionOtherRefreshCallback: OnRefreshCallback;
        sessionFront.refreshTimer.onRefresh = (callback => sessionFrontRefreshCallback = callback);
        sessionOther.refreshTimer.onRefresh = (callback => sessionOtherRefreshCallback = callback);

        await tracker.callbacks.willStart?.(sessionFront);
        await tracker.callbacks.willStart?.(sessionOther);
        expect(sessionFrontRefreshCallback!).toBeDefined();
        expect(sessionOtherRefreshCallback!).toBeDefined();

        // Bring sessionFront to the front, fire refresh on other session.
        tracker.callbacks.activeSession?.(sessionFront);
        sessionOtherRefreshCallback!(sessionOther);
        // No update gets scheduled
        expect(schedulePendingUpdateSpy).not.toHaveBeenCalled();
        // Fire refresh on front session, update gets scheduled
        sessionFrontRefreshCallback!(sessionFront);
        expect(schedulePendingUpdateSpy).toHaveBeenCalledWith('refreshTimer');

    });

    it('expandAll command force-expands all elements', async () => {
        await controller.activate(tracker as unknown as GDBTargetDebugTracker);

        const registerCommandMock = asMockedFunction(vscode.commands.registerCommand);
        const expandAllHandler = registerCommandMock.mock.calls.find(
            ([command]) => command === 'vscode-cmsis-debugger.testClass.expandAll'
        )?.[1] as (() => Promise<void>) | undefined;

        expect(expandAllHandler).toBeDefined();
        await expandAllHandler?.();

        expect(provider.expandAllElements).toHaveBeenCalled();
    });

    it('handleExpandAll delegates to expandAllElements on the tree data provider', async () => {
        const handleExpandAll = (controller as unknown as { handleExpandAll: () => Promise<void> }).handleExpandAll.bind(controller);

        await expect(handleExpandAll()).resolves.toBeUndefined();
        expect(provider.expandAllElements).toHaveBeenCalled();
    });

    it('collapseAll command collapses all tree elements', async () => {
        await controller.activate(tracker as unknown as GDBTargetDebugTracker);
        const registerCommandMock = asMockedFunction(vscode.commands.registerCommand);
        const collapseHandler = registerCommandMock.mock.calls.find(
            ([command]) => command === 'vscode-cmsis-debugger.testClass.collapseAll'
        )?.[1] as (() => void) | undefined;
        expect(collapseHandler).toBeDefined();
        collapseHandler?.();
        expect(provider.collapseAllElements).toHaveBeenCalled();
    });

    it('webviewProvider onToggle callback calls toggleById on the tree data provider', async () => {
        await controller.activate(tracker as unknown as GDBTargetDebugTracker);
        const webviewProvider = (controller as unknown as { _webviewProvider: { onToggle: ((id: string) => void) | undefined } })._webviewProvider;
        expect(webviewProvider).toBeDefined();
        jest.spyOn(provider, 'getNode').mockReturnValue(makeGuiNode('node-1'));
        const toggleSpy = jest.spyOn(provider, 'toggleById');
        webviewProvider!.onToggle?.('node-1');
        expect(toggleSpy).toHaveBeenCalledWith('node-1');
    });

    it('webviewProvider onLock callback delegates to handleLockInstanceById', async () => {
        await controller.activate(tracker as unknown as GDBTargetDebugTracker);
        const webviewProvider = (controller as unknown as { _webviewProvider: { onLock: ((id: string) => void) | undefined } })._webviewProvider;
        expect(webviewProvider).toBeDefined();
        const root = makeGuiNode('my-node');
        const inst = instanceFactory();
        inst.getGuiTree = jest.fn<ScvdGuiInterface[] | undefined, []>(() => [root]);
        inst.getInstanceKey.mockReturnValue(root.getGuiId());
        (controller as unknown as { _instances: unknown[] })._instances = [{ componentViewerInstance: inst, lockState: false, sessionId: 's1', dirtyWhileLocked: false }];

        webviewProvider!.onLock?.('my-node');
        expect((controller as unknown as { _instances: Array<{ lockState: boolean }> })._instances[0].lockState).toBe(true);
        expect(root.isLocked).toBe(true);
    });

    it('handleOnWillStartSession registers a refresh callback on the session timer', async () => {
        await controller.activate(tracker as unknown as GDBTargetDebugTracker);
        const session = debugSessionFactory('s1', []);
        await tracker.callbacks.willStart?.(session);
        expect(session.refreshTimer.onRefresh).toHaveBeenCalled();
    });

    it('setSvdPath is called on instance when svdPath is provided', async () => {
        const session = debugSessionFactory('s1', ['a.scvd'], 'stopped');
        // Set definitionPath on the debug session configuration
        (session.session as unknown as { configuration: { definitionPath: string } }).configuration = { definitionPath: '/path/to/device.svd' };
        (controller as unknown as { _activeSession?: typeof session })._activeSession = session;

        const setSvdPathSpy = jest.fn();
        instanceFactory.mockImplementationOnce(() => ({
            readModel: jest.fn().mockResolvedValue(undefined),
            update: jest.fn().mockResolvedValue(undefined),
            getGuiTree: jest.fn<ScvdGuiInterface[] | undefined, []>(() => []),
            updateActiveSession: jest.fn(),
            cancelExecution: jest.fn(),
            setSvdPath: setSvdPathSpy,
            getInstanceKey: jest.fn<string | undefined, []>(() => undefined),
        }));

        const readScvdFiles = getReadScvdFiles(controller);
        await readScvdFiles(tracker, session);

        expect(setSvdPathSpy).toHaveBeenCalledWith(expect.toEqualFsPath('/path/to/device.svd'));
    });

    it('handleOnStackTrace throws when session id does not match active session', async () => {
        const sessionA = debugSessionFactory('s1', [], 'stopped');
        const sessionB = debugSessionFactory('s2', [], 'stopped');
        (controller as unknown as { _activeSession?: typeof sessionA })._activeSession = sessionA;
        const handleOnStackTrace = (controller as unknown as { handleOnStackTrace: (s: typeof sessionA) => Promise<void> }).handleOnStackTrace.bind(controller);
        await expect(handleOnStackTrace(sessionB)).rejects.toThrow('Received stack trace event');
    });

    it('handleOnStackItemChanged throws when session id does not match active session', async () => {
        const sessionA = debugSessionFactory('s1', [], 'stopped');
        const sessionB = debugSessionFactory('s2', [], 'stopped');
        (controller as unknown as { _activeSession?: typeof sessionA })._activeSession = sessionA;
        const handleOnStackItemChanged = (controller as unknown as { handleOnStackItemChanged: (s: typeof sessionA) => Promise<void> }).handleOnStackItemChanged.bind(controller);
        await expect(handleOnStackItemChanged(sessionB)).rejects.toThrow('Received stack item changed event');
    });

    it('onDidChangeActiveStackItem tracker callback delegates to handleOnStackItemChanged', async () => {
        await controller.activate(tracker as unknown as GDBTargetDebugTracker);
        const sessionA = debugSessionFactory('s1', [], 'stopped');
        (controller as unknown as { _activeSession?: typeof sessionA })._activeSession = sessionA;
        const scheduleSpy = jest
            .spyOn(controller as unknown as { schedulePendingUpdate: (reason: UpdateReason) => void }, 'schedulePendingUpdate')
            .mockImplementation(() => undefined);
        await tracker.callbacks.activeStackItem?.({ session: sessionA });
        expect(scheduleSpy).toHaveBeenCalledWith('stackItemChanged');
    });

    describe('view state save and restore', () => {
        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('updates running target access context only when the active session changes', async () => {
            const executeCommandSpy = jest.spyOn(vscode.commands, 'executeCommand').mockResolvedValue(undefined);
            await controller.activate(tracker as unknown as GDBTargetDebugTracker);
            executeCommandSpy.mockClear();

            const session = debugSessionFactory('s1');
            (session as unknown as { canAccessWhileRunning: boolean }).canAccessWhileRunning = true;
            await tracker.callbacks.willStart?.(session);

            expect(executeCommandSpy).not.toHaveBeenCalledWith('setContext', 'testClass.canAccessWhileRunning', true);
            executeCommandSpy.mockClear();

            await tracker.callbacks.activeSession?.(session);

            expect(executeCommandSpy).toHaveBeenCalledWith('setContext', 'testClass.canAccessWhileRunning', true);
            executeCommandSpy.mockClear();

            await tracker.callbacks.activeSession?.(undefined);

            expect(executeCommandSpy).toHaveBeenCalledWith('setContext', 'testClass.canAccessWhileRunning', false);
        });

        it('restores a confirmed field after restarting and keeps a cleared filter after a stale session stops', async () => {
            const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'cmsis-view-session-'));
            const target = { solution: path.join(directory, 'Demo.csolution.yml'), target: 'Board', processor: 'Core0' };
            // The solution is a fresh file within the temporary test directory.
            // eslint-disable-next-line security/detect-non-literal-fs-filename
            await fs.writeFile(target.solution, '');
            const resolve = jest.spyOn(stateTargets, 'resolveStateTarget').mockResolvedValue(target);
            asMockedFunction(readProjectViewerState).mockReturnValue({ filterPattern: 'legacy' });
            provider = new ComponentViewerTreeDataProvider();
            controller = createController(context, provider);
            const first = debugSessionFactory('first');
            const stale = debugSessionFactory('stale');
            try {
                await controller.activate(tracker as unknown as GDBTargetDebugTracker);
                await tracker.callbacks.activeSession?.(stale);
                await tracker.callbacks.activeSession?.(first);
                expect(provider.filter).toEqual({ kind: 'text', text: 'legacy' });
                const input = openFilterTree();
                input._handlers.onDidTriggerButton[0](input.buttons[0]);
                input.value = 'Enable';
                input._handlers.onDidAccept[0]();
                input.value = '1';
                input._handlers.onDidAccept[0]();
                input._handlers.onDidHide[0]();
                await tracker.callbacks.activeSession?.(debugSessionFactory('restart'));
                expect(provider.filter).toEqual({ kind: 'field', label: 'Enable', value: '1' });
                const clear = jest.mocked(vscode.commands.registerCommand).mock.calls
                    .find(([id]) => id.endsWith('.clearFilter'))?.[1];
                expect(clear).toBeDefined();
                await clear?.();
                await tracker.callbacks.willStop?.(stale);
                await tracker.callbacks.activeSession?.(debugSessionFactory('renamed'));
                expect(provider.filter).toBeUndefined();
                const saved = await readViewState(target, 'testClass');
                expect(saved?.branches).toBeDefined();
                expect(saved?.branches?.filter).toBeUndefined();
            } finally {
                resolve.mockRestore();
                await fs.rm(directory, { recursive: true, force: true });
            }
        });

        it('keeps edits on their original session and ignores a late initial load', async () => {
            const first = debugSessionFactory('first');
            const second = debugSessionFactory('second');
            const late = debugSessionFactory('late');
            let finishLoad: (() => void) | undefined;
            late.getConfigStateKey = () => new Promise(resolve => { finishLoad = () => resolve('late'); });
            asMockedFunction(readProjectViewerState).mockImplementation((_view, key) => ({ filterPattern: key }));
            await controller.activate(tracker as unknown as GDBTargetDebugTracker);
            const delayed = tracker.callbacks.activeSession?.(late);
            await tracker.callbacks.activeSession?.(first);
            const disable = asMockedFunction(vscode.commands.registerCommand).mock.calls
                .find(([id]) => id.endsWith('.disablePeriodicUpdate'))?.[1];
            expect(disable).toBeDefined();
            await disable?.();
            await tracker.callbacks.activeSession?.(second);
            finishLoad?.();
            await delayed;
            expect(provider.restoreState).toHaveBeenLastCalledWith(expect.objectContaining({
                branches: expect.objectContaining({ filter: { kind: 'text', text: 'second' } }),
            }));
            await tracker.callbacks.activeSession?.(first);
            expect(provider.restoreState).toHaveBeenLastCalledWith(expect.objectContaining({
                periodic: false, branches: expect.objectContaining({ filter: { kind: 'text', text: 'first' } }),
            }));
            expect(readProjectViewerState).toHaveBeenCalledTimes(3);
        });

        it('seeds a session from project-local viewer settings', async () => {
            asMockedFunction(readProjectViewerState).mockReturnValue({
                periodicUpdateEnabled: false,
                filterPattern: 'word',
            });
            await controller.activate(tracker as unknown as GDBTargetDebugTracker);
            const session = debugSessionFactory('s1');
            await tracker.callbacks.activeSession?.(session);

            expect(readProjectViewerState).toHaveBeenCalledWith('testClass', 's1', undefined);
            expect((controller as unknown as { _refreshTimerEnabled: boolean })._refreshTimerEnabled).toBe(false);
            expect(vscode.commands.executeCommand).toHaveBeenCalledWith('setContext', 'testClass.periodicUpdateEnabled', false);
            expect(provider.restoreState).toHaveBeenCalledWith(expect.objectContaining({ branches: expect.objectContaining({ filter: { kind: 'text', text: 'word' } }) }));
            expect(vscode.commands.executeCommand).toHaveBeenCalledWith('setContext', 'testClass.filterActive', true);
        });

        it('resetViewState resets runtime view state', async () => {
            jest.spyOn(vscode.workspace, 'getConfiguration').mockReturnValue({
                update: jest.fn().mockResolvedValue(undefined),
                inspect: jest.fn().mockReturnValue({ globalValue: {}, workspaceValue: {} }),
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
            } as any);
            (controller as unknown as { _refreshTimerEnabled: boolean })._refreshTimerEnabled = false;
            await controller.resetViewState();

            expect(clearComponentViewerState).toHaveBeenCalledWith('testClass');
            expect((controller as unknown as { _refreshTimerEnabled: boolean })._refreshTimerEnabled).toBe(true);
            expect(vscode.commands.executeCommand).toHaveBeenCalledWith('setContext', 'testClass.periodicUpdateEnabled', true);
            expect(provider.restoreState).toHaveBeenCalledWith({});
            expect(vscode.commands.executeCommand).toHaveBeenCalledWith('setContext', 'testClass.filterActive', false);
        });

        it('resetViewState unlocks loaded instances and root nodes', async () => {
            const rootNode = makeGuiNode('root');
            rootNode.isLocked = true;
            const wrapper = {
                componentViewerInstance: {
                    getGuiTree: jest.fn().mockReturnValue([rootNode]),
                },
                lockState: true,
                sessionId: 's1',
                dirtyWhileLocked: false,
            } as unknown as ComponentViewerInstancesWrapper;
            (controller as unknown as { _instances: ComponentViewerInstancesWrapper[] })._instances = [wrapper];
            await controller.resetViewState();

            expect(wrapper.lockState).toBe(false);
            expect(rootNode.isLocked).toBe(false);
        });

        it('keeps edits in a session without an identifiable project', async () => {
            await controller.activate(tracker as unknown as GDBTargetDebugTracker);
            const session = debugSessionFactory('memory');
            await tracker.callbacks.activeSession?.(session);
            const view = controller as unknown as { saveCurrentState: (patch: { periodic: boolean }) => Promise<void> };
            await view.saveCurrentState({ periodic: false });
            await tracker.callbacks.activeSession?.(undefined);
            await tracker.callbacks.activeSession?.(session);
            expect(vscode.commands.executeCommand).toHaveBeenCalledWith('setContext', 'testClass.periodicUpdateEnabled', false);
        });
    });

    describe('emptyMessageForActiveSession', () => {
        const getEmptyMessage = (c: TestClass) =>
            (c as unknown as { emptyMessageForActiveSession: () => string }).emptyMessageForActiveSession.bind(c);
        const setActiveSession = (c: TestClass, s: Session) =>
            ((c as unknown as { _activeSession?: Session })._activeSession = s);
        const setInstances = (c: TestClass, instances: ComponentViewerInstancesWrapper[]) =>
            ((c as unknown as { _instances: ComponentViewerInstancesWrapper[] })._instances = instances);
        const setRefreshTimerEnabled = (c: TestClass, enabled: boolean) =>
            ((c as unknown as { _refreshTimerEnabled: boolean })._refreshTimerEnabled = enabled);
        const instanceForSession = (sessionId: string) =>
            ({ sessionId } as unknown as ComponentViewerInstancesWrapper);
        const sessionWithAccess = (id: string, targetState: Session['targetState'], canAccess: boolean): Session => {
            const session = debugSessionFactory(id, [], targetState);
            (session as unknown as { canAccessWhileRunning: boolean }).canAccessWhileRunning = canAccess;
            return session;
        };

        it('returns empty string when there is no active session', () => {
            expect(getEmptyMessage(controller)()).toBe('');
        });

        it('returns empty string while target state is unknown (keeps spinner during startup)', () => {
            setActiveSession(controller, debugSessionFactory('s1', [], 'unknown'));
            setInstances(controller, [instanceForSession('s1')]);
            expect(getEmptyMessage(controller)()).toBe('');
        });

        it('returns no-data text when the active session has no loaded instances', () => {
            setActiveSession(controller, debugSessionFactory('s1', [], 'stopped'));
            setInstances(controller, []);
            expect(getEmptyMessage(controller)()).toBe('No component data available');
        });

        it('prompts to pause when running and the auxiliary GDB is not off', () => {
            setActiveSession(controller, sessionWithAccess('s1', 'running', false));
            setInstances(controller, [instanceForSession('s1')]);
            expect(getEmptyMessage(controller)()).toBe('Target is running...\nPause target to load data');
        });

        it('prompts to pause or enable periodic update when running with periodic update off', () => {
            setActiveSession(controller, sessionWithAccess('s1', 'running', true));
            setInstances(controller, [instanceForSession('s1')]);
            setRefreshTimerEnabled(controller, false);
            expect(getEmptyMessage(controller)()).toBe('Target is running...\nPause target or enable Periodic Update to load data');
        });

        it('returns empty string when running, accessible, and periodic update is on', () => {
            setActiveSession(controller, sessionWithAccess('s1', 'running', true));
            setInstances(controller, [instanceForSession('s1')]);
            setRefreshTimerEnabled(controller, true);
            expect(getEmptyMessage(controller)()).toBe('');
        });
    });
});
