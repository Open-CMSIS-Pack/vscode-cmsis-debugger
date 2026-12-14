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

import * as vscode from 'vscode';

const SETTINGS_KEY = 'vscode-cmsis-debugger.viewState';

type ViewStateEntry = {
    componentViewer: ComponentViewerState;
    corePeripherals: ComponentViewerState;
    cpuStatesEnabled: boolean;
    liveWatchPeriodicUpdateEnabled: boolean;
};
type ViewStateByConfigKey = Record<string, Partial<ViewStateEntry>>;

interface ComponentViewerState {
    periodicUpdateEnabled?: boolean;
    filterPattern?: string;
}

/* eslint-disable security/detect-object-injection */
// User settings are read for completeness, but are not expected in normal use.
// If User state exists, it acts as a default and Workspace state overrides it.
type BooleanView = 'cpuStatesEnabled' | 'liveWatchPeriodicUpdateEnabled';

function readBooleanViewState(configStateKey: string, dynamicView: BooleanView, globalOnly = false): boolean | undefined {
    const inspection = vscode.workspace.getConfiguration().inspect<ViewStateByConfigKey>(SETTINGS_KEY);
    const globalEntry = inspection?.globalValue?.[configStateKey];
    const workspaceEntry = inspection?.workspaceValue?.[configStateKey];
    const global = globalEntry?.[dynamicView];
    return globalOnly ? global : workspaceEntry?.[dynamicView] ?? global;
}

// Writes view state only to Workspace settings.
async function writeWorkspaceDynamicViewState(configStateKey: string, dynamicView: BooleanView, state: boolean | undefined): Promise<void> {
    const inspection = vscode.workspace.getConfiguration().inspect<ViewStateByConfigKey>(SETTINGS_KEY);
    const entriesToStore: ViewStateByConfigKey = { ...(inspection?.workspaceValue ?? {}) };
    const entryToStore: Partial<ViewStateEntry> = { ...(entriesToStore[configStateKey] ?? {}) };
    if (state === undefined) {
        // Undefined means this dynamic view has no workspace override, so remove it from the stored entry.
        delete entryToStore[dynamicView];
    } else {
        entryToStore[dynamicView] = state;
    }
    if (Object.keys(entryToStore).length === 0) {
        // Drop empty debug configuration entries instead of leaving empty objects in settings.json.
        delete entriesToStore[configStateKey];
    } else {
        entriesToStore[configStateKey] = entryToStore;
    }
    // VS Code removes the entire setting when the updated value is undefined.
    const valueToStore = Object.keys(entriesToStore).length === 0 ? undefined : entriesToStore;
    await vscode.workspace.getConfiguration().update(SETTINGS_KEY, valueToStore, vscode.ConfigurationTarget.Workspace);
}

// Clears one view only, leaving the other view states untouched.
// The state is cleared from either Workspace or User settings.
async function clearDynamicViewState<T extends keyof ViewStateEntry>(dynamicView: T, target: vscode.ConfigurationTarget, folder?: vscode.Uri): Promise<void> {
    const configuration = vscode.workspace.getConfiguration(undefined, folder);
    const inspection = configuration.inspect<ViewStateByConfigKey>(SETTINGS_KEY);
    const storedEntries = target === vscode.ConfigurationTarget.Global ? inspection?.globalValue
        : target === vscode.ConfigurationTarget.WorkspaceFolder ? inspection?.workspaceFolderValue : inspection?.workspaceValue;
    if (target === vscode.ConfigurationTarget.WorkspaceFolder && !storedEntries) return;
    const entriesToStore: ViewStateByConfigKey = { ...(storedEntries ?? {}) };
    for (const configStateKey of Object.keys(entriesToStore)) {
        const entryToStore: Partial<ViewStateEntry> = { ...(entriesToStore[configStateKey] ?? {}) };
        // Remove only this dynamic view while preserving other view state for the same debug configuration.
        delete entryToStore[dynamicView];
        if (Object.keys(entryToStore).length === 0) {
            // Drop empty debug configuration entries instead of leaving empty objects in settings.json.
            delete entriesToStore[configStateKey];
        } else {
            entriesToStore[configStateKey] = entryToStore;
        }
    }
    // VS Code removes the entire setting when the updated value is undefined.
    const valueToStore = Object.keys(entriesToStore).length === 0 ? undefined : entriesToStore;
    await configuration.update(SETTINGS_KEY, valueToStore, target);
}
/* eslint-enable security/detect-object-injection */

// Full reset clears both Workspace state and any pre-existing User state for all views.
export async function clearAllViewState(): Promise<void> {
    await Promise.all([
        vscode.workspace.getConfiguration().update(SETTINGS_KEY, undefined, vscode.ConfigurationTarget.Workspace),
        vscode.workspace.getConfiguration().update(SETTINGS_KEY, undefined, vscode.ConfigurationTarget.Global),
        ...(vscode.workspace.workspaceFolders ?? []).map(async folder => {
            const config = vscode.workspace.getConfiguration(undefined, folder.uri);
            if (config.inspect(SETTINGS_KEY)?.workspaceFolderValue !== undefined) {
                await config.update(SETTINGS_KEY, undefined, vscode.ConfigurationTarget.WorkspaceFolder);
            }
        }),
    ]);
}

// -------------------------------------------------------------------------------------------------
// Component Viewer and Core Peripherals
// -------------------------------------------------------------------------------------------------

/** Seed the project file only from settings owned by this workspace or folder. */
export function readProjectViewerState(viewer: string, key: string, folder?: vscode.Uri): ComponentViewerState | undefined {
    if (viewer !== 'componentViewer' && viewer !== 'corePeripherals') return undefined;
    const inspection = vscode.workspace.getConfiguration(undefined, folder).inspect<ViewStateByConfigKey>(SETTINGS_KEY);
    // The configuration key and the validated viewer name are literal dictionary keys.
    /* eslint-disable security/detect-object-injection */
    const workspace = inspection?.workspaceValue?.[key]?.[viewer];
    const local = inspection?.workspaceFolderValue?.[key]?.[viewer];
    /* eslint-enable security/detect-object-injection */
    return local ? { ...workspace, ...local } : workspace;
}

export async function clearComponentViewerState(viewId: string): Promise<void> {
    if (viewId !== 'componentViewer' && viewId !== 'corePeripherals') {
        return;
    }
    await Promise.all([
        clearDynamicViewState(viewId, vscode.ConfigurationTarget.Workspace),
        ...(vscode.workspace.workspaceFolders ?? []).map(folder =>
            clearDynamicViewState(viewId, vscode.ConfigurationTarget.WorkspaceFolder, folder.uri)),
    ]);
}

// -------------------------------------------------------------------------------------------------
// CPU States
// -------------------------------------------------------------------------------------------------

export function readCpuStates(configStateKey: string): boolean | undefined {
    return readBooleanViewState(configStateKey, 'cpuStatesEnabled');
}

export async function writeCpuStates(configStateKey: string, enabled: boolean): Promise<void> {
    const userState = readBooleanViewState(configStateKey, 'cpuStatesEnabled', true);
    // If 'User' settings disable cpuStatesEnabled but this 'Workspace' enables it,
    // write true explicitly so the 'User' value does not bleed through.
    const stateToStore = enabled ? userState === false ? true : undefined : false;
    await writeWorkspaceDynamicViewState(configStateKey, 'cpuStatesEnabled', stateToStore);
}

// -------------------------------------------------------------------------------------------------
// Live Watch
// -------------------------------------------------------------------------------------------------

export function readLiveWatchState(configStateKey: string): boolean | undefined {
    return readBooleanViewState(configStateKey, 'liveWatchPeriodicUpdateEnabled');
}

export async function writeLiveWatchState(configStateKey: string, periodicUpdateEnabled: boolean): Promise<void> {
    const userState = readBooleanViewState(configStateKey, 'liveWatchPeriodicUpdateEnabled', true);
    // If 'User' settings disable liveWatchPeriodicUpdateEnabled but this 'Workspace' enables it,
    // write true explicitly so the 'User' value does not bleed through.
    const stateToStore = periodicUpdateEnabled ? userState === false ? true : undefined : false;
    await writeWorkspaceDynamicViewState(configStateKey, 'liveWatchPeriodicUpdateEnabled', stateToStore);
}

export async function clearLiveWatchState(): Promise<void> {
    await Promise.all([
        clearDynamicViewState('liveWatchPeriodicUpdateEnabled', vscode.ConfigurationTarget.Workspace),
        clearDynamicViewState('liveWatchPeriodicUpdateEnabled', vscode.ConfigurationTarget.Global),
    ]);
}
