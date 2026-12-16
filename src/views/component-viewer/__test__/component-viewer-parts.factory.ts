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
import { ComponentViewerTreeDataProvider } from '../component-viewer-tree-view';

export function treeDataProviderFactory(): jest.Mocked<ComponentViewerTreeDataProvider> {
    const eventEmitter = new vscode.EventEmitter<void>();
    const provider: Partial<jest.Mocked<ComponentViewerTreeDataProvider>> = {
        onDidChangeTreeData: jest.fn(eventEmitter.event),
        onWillStopSession: jest.fn(),
        isExpanded: jest.fn().mockReturnValue(false),
        isPinsOnly: jest.fn().mockReturnValue(false),
        getNode: jest.fn(),
        toggleById: jest.fn(),
        getChildren: jest.fn(),
        expandAllElements: jest.fn(),
        collapseAllElements: jest.fn(),
        setRoots: jest.fn(),
        clear: jest.fn(),
        refresh: jest.fn().mockImplementation(() => eventEmitter.fire()),
        setFilter: jest.fn(),
        restoreState: jest.fn(),
        branchState: jest.fn(() => ({ expanded: [], pinsOnly: [], closed: [], showAll: [], suppressAutoExpand: false })),
        pinnedKeys: jest.fn(() => []),
        captureFilterState: jest.fn(() => jest.fn()),
        isFilterActive: false,
    };
    return provider as unknown as jest.Mocked<ComponentViewerTreeDataProvider>;
}
