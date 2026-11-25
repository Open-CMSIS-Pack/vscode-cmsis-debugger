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

require('domain');
const { URI } = require('vscode-uri');
const path = require('path');
const fs = require('fs');

URI.joinPath = (base, ...paths) => URI.file(path.join(base.fsPath, ...paths));

const EnvironmentVariableMutatorType = {
    Replace: 1,
    Append: 2,
    Prepend: 3
};

const StatusBarAlignment = {
    Left: 1,
    Right: 2
};

const ConfigurationTarget = {
    Global: 1,
    Workspace: 2,
};

const FileType = {
    Unknown: 0,
    File: 1,
    Directory: 2,
    SymbolicLink: 64,
};

const MockTreeItemCollapsibleState = {
    None: 0,
    Collapsed: 1,
    Expanded: 2
};

class MockTreeItem {
    label;
    description;
    contextValue;
    collapsibleState;
    constructor(label, collapsibleState) {
        this.label = label;
        this.collapsibleState = collapsibleState;
    }
}

class MockRelativePattern {
    baseUri;
    base;
    pattern;
    constructor(base, pattern) {
        this.baseUri = base.uri ?? base;
        this.base = base;
        this.pattern = pattern;
    }
}

class MockTabInputCustom {
    constructor(uri, viewType) {
        this.uri = uri;
        this.viewType = viewType;
    }
}

function createMockFileSystemWatcher() {
    const handlers = { create: [], change: [], delete: [] };
    return {
        onDidCreate: jest.fn(callback => {
            handlers.create.push(callback);
            return { dispose: jest.fn() };
        }),
        onDidChange: jest.fn(callback => {
            handlers.change.push(callback);
            return { dispose: jest.fn() };
        }),
        onDidDelete: jest.fn(callback => {
            handlers.delete.push(callback);
            return { dispose: jest.fn() };
        }),
        dispose: jest.fn(),
        _handlers: handlers,
    };
}

module.exports = {
    EventEmitter: jest.fn(() => {
        const callbacks = new Set();
        let disposed = false;
        return {
            dispose: jest.fn(() => {
                disposed = true;
                callbacks.clear();
            }),
            event: (callback, thisArg, disposables) => {
                const listener = event => callback.call(thisArg, event);
                if (!disposed) {
                    callbacks.add(listener);
                }
                const subscription = { dispose: jest.fn(() => { callbacks.delete(listener); }) };
                disposables?.push(subscription);
                return subscription;
            },
            fire: event => {
                for (const callback of [...callbacks]) {
                    if (callbacks.has(callback)) {
                        callback(event);
                    }
                }
            }
        };
    }),
    Uri: URI,
    TabInputCustom: MockTabInputCustom,
    ViewColumn: { Beside: -2, Two: 2 },
    RelativePattern: MockRelativePattern,
    TreeItem: MockTreeItem,
    TreeItemCollapsibleState: MockTreeItemCollapsibleState,
    window: {
        tabGroups: {
            get all() { return []; },
        },
        createOutputChannel: jest.fn(() => ({
            appendLine: jest.fn(),
            trace: jest.fn(),
            debug: jest.fn(),
            info: jest.fn(),
            warn: jest.fn(),
            error: jest.fn(),
        })),
        createStatusBarItem: jest.fn(() => ({
            id: 'mockStatusBarItem',
            alignment: StatusBarAlignment.Left,
            text: '',
            show: jest.fn(),
            hide: jest.fn(),
            dispose: jest.fn(),
        })),
        createTreeView: jest.fn(() => ({
            dispose: jest.fn(),
            onDidExpandElement: jest.fn(),
            onDidCollapseElement: jest.fn(),
            reveal: jest.fn().mockResolvedValue(undefined),
        })),
        registerTreeDataProvider: jest.fn(() => ({ dispose: jest.fn() })),
        registerWebviewViewProvider: jest.fn(() => ({ dispose: jest.fn() })),
        registerCustomEditorProvider: jest.fn(() => ({ dispose: jest.fn() })),
        onDidChangeWindowState: jest.fn(() => ({ dispose: jest.fn() })),
        showErrorMessage: jest.fn(),
        showInformationMessage: jest.fn(() => Promise.resolve(undefined)),
        showWarningMessage: jest.fn(),
        showInputBox: jest.fn(),
        showOpenDialog: jest.fn(),
        showQuickPick: jest.fn(),
        showTextDocument: jest.fn(),
        createInputBox: jest.fn(() => {
            const handlers = { onDidChangeValue: [], onDidAccept: [], onDidHide: [] };
            return {
                placeholder: '',
                prompt: '',
                value: '',
                ignoreFocusOut: false,
                onDidChangeValue: jest.fn(cb => { handlers.onDidChangeValue.push(cb); return { dispose: jest.fn() }; }),
                onDidAccept: jest.fn(cb => { handlers.onDidAccept.push(cb); return { dispose: jest.fn() }; }),
                onDidHide: jest.fn(cb => { handlers.onDidHide.push(cb); return { dispose: jest.fn() }; }),
                show: jest.fn(),
                hide: jest.fn(),
                dispose: jest.fn(),
                _handlers: handlers,
            };
        }),
        withProgress: jest.fn((options, task) => task({ report: jest.fn() })),
    },
    env: {
        clipboard: {
            readText: jest.fn(),
            writeText: jest.fn()
        }
    },
    workspace: {
        getConfiguration: jest.fn(() => ({
            get: jest.fn(),
            update: jest.fn().mockResolvedValue(undefined),
            inspect: jest.fn().mockReturnValue(undefined),
        })),
        onDidChangeConfiguration: jest.fn(() => ({ dispose: jest.fn() })),
        fs: {
            readFile: jest.fn(uri => {
                const buffer = fs.readFileSync(uri.fsPath);
                return new Promise(resolve => resolve(new Uint8Array(buffer)));
            }),
            writeFile: jest.fn((uri, contents) => {
                fs.mkdirSync(path.dirname(uri.fsPath), { recursive: true });
                fs.writeFileSync(uri.fsPath, Buffer.from(contents));
                return Promise.resolve();
            }),
            createDirectory: jest.fn(uri => {
                fs.mkdirSync(uri.fsPath, { recursive: true });
                return Promise.resolve();
            }),
            delete: jest.fn(uri => fs.promises.rm(uri.fsPath, { force: true })),
            readDirectory: jest.fn(() => Promise.resolve([])),
            stat: jest.fn(uri => new Promise((resolve, reject) => {
                fs.stat(uri.fsPath, (error, stats) => {
                    if (error) {
                        reject(error);
                        return;
                    }
                    resolve({
                        type: stats.isDirectory() ? FileType.Directory : FileType.File,
                        ctime: stats.ctimeMs,
                        mtime: stats.mtimeMs,
                        size: stats.size,
                    });
                });
            }))
        },
        findFiles: jest.fn(() => Promise.resolve([])),
        getWorkspaceFolder: jest.fn(() => undefined),
        createFileSystemWatcher: jest.fn(() => createMockFileSystemWatcher()),
        workspaceFolders: [
            {
                uri: URI.file(path.join(__dirname, '..')),
                name: 'folderName',
                index: 0
            }
        ]
    },
    extensions: {
        getExtension: jest.fn(),
        onDidChange: jest.fn(() => ({ dispose: jest.fn() })),
    },
    commands: {
        executeCommand: jest.fn(),
        // Default to all views in extension having been correctly loaded
        getCommands: jest.fn(() => Promise.resolve([
            // Real views in extension
            'cmsis-debugger.liveWatch.open',
            'cmsis-debugger.liveWatch.focus',
            'cmsis-debugger.componentViewer.open',
            'cmsis-debugger.componentViewer.focus',
            'cmsis-debugger.corePeripherals.open',
            'cmsis-debugger.corePeripherals.focus',
            'cmsis-debugger.traceConfiguration.open',
            'cmsis-debugger.traceConfiguration.focus',
        ])),
        registerCommand: jest.fn(),
    },
    debug: {
        registerDebugConfigurationProvider: jest.fn(),
        registerDebugAdapterTrackerFactory: jest.fn(),
        onDidChangeActiveDebugSession: jest.fn(),
        onDidChangeActiveStackItem: jest.fn(),
        activeStackItem: undefined,
        activeDebugConsole: {
            append: jest.fn(),
            appendLine: jest.fn()
        }
    },
    EnvironmentVariableMutatorType,
    StatusBarAlignment,
    ConfigurationTarget,
    FileType,
};
