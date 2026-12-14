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
import type { ScvdGuiInterface } from './model/scvd-gui-interface';
import { ComponentViewerTreeDataProvider } from './component-viewer-tree-view';
import { componentViewerLogger } from '../../logger';
import type { FlatRow, HostToWebviewMessage, TableLayout, WebviewToHostMessage } from '../../webviews/tree-table/src/types';
import { isViewerState } from './component-view-state';

/**
 * Renders the Component Viewer tree as a React-based HTML table inside a
 * sidebar {@link vscode.WebviewView}.
 *
 * The React bundle (`dist/webviews/tree-table.js`) is loaded in the webview
 * shell and receives the tree state via `postMessage` whenever data changes.
 * The webview sends back row actions.
 */
export class ComponentViewerWebviewProvider implements vscode.WebviewViewProvider {
    private _view: vscode.WebviewView | undefined;
    private _dataChangeDisposable: vscode.Disposable | undefined;
    private _loading = false;
    private _emptyMessage = '';
    private _renderScheduled = false;
    private _pendingViewStateReset = false;
    private readonly _pinTargets = new WeakMap<ScvdGuiInterface, number>();
    private _lastPinTarget = 0;

    private revision = 0;
    private connected = false;
    private inFlight: number | undefined;
    private dirty = false;
    private readonly renders = new Map<number, Map<string, ScvdGuiInterface>>();
    private pendingMenu: { invocation: string; id: string; node: ScvdGuiInterface } | undefined;
    private expiry: ReturnType<typeof setTimeout> | undefined;
    private session: string | undefined;
    private layout: TableLayout = {};
    private removedSelection: string | undefined;
    private sendLayout = true;
    private discardLayoutBefore = 0;
    public onPinChanged?: (branchesChanged: boolean) => void;
    public onLayout?: (session: string, layout: TableLayout, at: number) => void;

    public bindSession(session: string | undefined, layout: TableLayout): void {
        this.session = session;
        this.removedSelection = undefined;
        const { selected, columnWidth, scrollTop } = layout;
        this.layout = {
            ...(selected !== undefined && { selected }),
            ...(columnWidth !== undefined && { columnWidth }),
            ...(scrollTop !== undefined && { scrollTop }),
        };
        this.sendLayout = true;
        this.clearMenu();
        this.renders.clear();
        this.inFlight = undefined;
        this.render();
    }

    public removeSelection(key: string): void {
        if (this.layout.selected !== key) return;
        this.layout.selected = null;
        this.removedSelection = key;
        this.render();
    }

    private clearMenu(): void {
        clearTimeout(this.expiry);
        this.pendingMenu = undefined;
    }

    public takeMenu(invocation: unknown, id: unknown): ScvdGuiInterface | undefined {
        const menu = this.pendingMenu;
        if (!menu || menu.invocation !== invocation || menu.id !== id) return undefined;
        this.clearMenu();
        return menu.node;
    }

    /**
     * Callback invoked when a tree node is toggled (expanded/collapsed) in the
     * webview.  Set by the owner (ComponentViewerBase) so it can delegate to
     * the tree-data-provider's expansion tracking.
     */
    public onToggle: ((id: string) => void) | undefined;

    /**
     * Callback invoked when the lock/unlock button is clicked.
     */
    public onLock: ((id: string) => void) | undefined;

    constructor(
        private readonly _dataProvider: ComponentViewerTreeDataProvider,
        private readonly _extensionUri: vscode.Uri,
    ) {}

    /* ------------------------------------------------------------------ */
    /*  vscode.WebviewViewProvider                                        */
    /* ------------------------------------------------------------------ */

    public resolveWebviewView(
        webviewView: vscode.WebviewView,
        _context: vscode.WebviewViewResolveContext,
        _token: vscode.CancellationToken,
    ): void {
        this._view = webviewView;

        const codiconPath = vscode.Uri.joinPath(
            this._extensionUri, 'node_modules', '@vscode', 'codicons', 'dist', 'codicon.css'
        );
        const codiconCssUri = webviewView.webview.asWebviewUri(codiconPath);

        const scriptPath = vscode.Uri.joinPath(
            this._extensionUri, 'dist', 'webviews', 'tree-table.js'
        );
        const scriptUri = webviewView.webview.asWebviewUri(scriptPath);

        const stylePath = vscode.Uri.joinPath(
            this._extensionUri, 'dist', 'webviews', 'tree-table.css'
        );
        const styleUri = webviewView.webview.asWebviewUri(stylePath);

        webviewView.webview.options = {
            enableScripts: true,
            localResourceRoots: [this._extensionUri],
        };

        // Set the static HTML shell once — React mounts into <div id="root">.
        webviewView.webview.html = this.buildShell(
            webviewView.webview.cspSource ?? '',
            String(codiconCssUri),
            String(styleUri),
            String(scriptUri),
        );

        // Listen for messages from the webview (expand/collapse, lock).
        webviewView.webview.onDidReceiveMessage((msg: WebviewToHostMessage) => {
            this.handleMessage(msg);
        });

        // Re-render whenever the data model fires a change.
        this._dataChangeDisposable?.dispose();
        this._dataChangeDisposable = this._dataProvider.onDidChangeTreeData(() => {
            this.render();
        });

        // Also dispose the listener when the webview itself is disposed.
        webviewView.onDidDispose(() => {
            this._dataChangeDisposable?.dispose();
            this._dataChangeDisposable = undefined;
            this.clearMenu();
            this.inFlight = undefined;
            this.connected = false;
            this.renders.clear();
            this._view = undefined;
        });

        // Initial render — send tree data to the React app.
        this.render();
    }

    /* ------------------------------------------------------------------ */
    /*  Public helpers                                                     */
    /* ------------------------------------------------------------------ */

    /**
     * Set the loading state shown in the webview.  When `true`, an indeterminate
     * progress bar is shown instead of the table or the empty-state message.
     */
    public setLoading(loading: boolean): void {
        this._loading = loading;
        this.render();
    }

    /** Set the text shown when the view has no rows and is not loading. */
    public setEmptyMessage(message: string): void {
        this._emptyMessage = message;
        this.render();
    }

    /** Reset webview-local UI state such as column width and scroll position. */
    public resetViewState(): void {
        this.discardLayoutBefore = performance.timeOrigin + performance.now();
        this._pendingViewStateReset = true;
        this.render();
    }

    /* ------------------------------------------------------------------ */
    /*  Internal rendering                                                */
    /* ------------------------------------------------------------------ */

    /** Coalesce back-to-back state changes in the same tick into one render. */
    private render(): void {
        if (this._renderScheduled) {
            return;
        }
        this._renderScheduled = true;
        Promise.resolve().then(() => {
            this._renderScheduled = false;
            this.flushRender();
        });
    }

    private flushRender(): void {
        if (!this._view) {
            return;
        }

        const filter = this._dataProvider.filter;
        const expression = filter?.kind === 'field' ? `${filter.label}: ${filter.value}` : filter?.text;
        const description = expression === undefined ? '' : `(Filter: ${expression})`;
        if ((this._view.description ?? '') !== description) {
            this._view.description = description;
        }

        // A right-click can still refer to the displayed revision until React commits
        // the next one. Coalesce newer models while a single delivery is outstanding.
        if (this.inFlight !== undefined) {
            this.dirty = true;
            return;
        }
        this.dirty = false;
        const roots = this._dataProvider.getChildren();
        const nodes = new Map<string, ScvdGuiInterface>();
        const rows = this.serializeNodes(roots, 0, nodes);
        const revision = ++this.revision;
        this.renders.set(revision, nodes);
        if (this.connected) this.inFlight = revision;
        for (const old of this.renders.keys()) {
            if (old < revision - 1) this.renders.delete(old);
        }
        // Show the filter-specific message only when an active filter filtered
        // out all rows from a non-empty underlying tree.
        const emptyMessage = this._dataProvider.isFilterActive && this._dataProvider.hasRoots && rows.length === 0
            ? 'No matching filter results'
            : this._emptyMessage;

        const noun = this._view.viewType.endsWith('componentViewer') ? 'Component' : 'Peripheral';
        const message: HostToWebviewMessage = {
            revision,
            ...(this.session !== undefined && { session: this.session }),
            ...(this.sendLayout && { layout: this.layout }),
            ...(this.removedSelection !== undefined && { removedSelection: this.removedSelection }),
            type: 'update', rows, loading: this._loading,
            features: {
                lockable: true,
                lockTooltip: `Lock ${noun} Display`,
                unlockTooltip: `Unlock ${noun} Display`,
            },
            emptyMessage,
            resetViewState: this._pendingViewStateReset,
        };
        this._pendingViewStateReset = false;
        this.sendLayout = false;
        this.removedSelection = undefined;
        this._view.webview.postMessage(message);
    }

    /**
     * Recursively flatten the tree into an array of {@link FlatRow} objects.
     * Expanded parents have their children serialized immediately afterward
     * with an increased depth level.
     */
    private serializeNodes(nodes: ScvdGuiInterface[], depth: number, rendered: Map<string, ScvdGuiInterface>): FlatRow[] {
        const result: FlatRow[] = [];
        for (const node of nodes) {
            const rawId = node.getGuiId();
            if (!rawId) {
                continue;
            }
            rendered.set(rawId, node);
            const children = node.getGuiChildren();
            const hasChildren = children.length > 0;
            const expanded = hasChildren && this._dataProvider.isExpanded(node);
            const row: FlatRow = {
                id: rawId,
                ...(node.stateKey !== undefined && { stateKey: node.stateKey }),
                depth,
                hasChildren,
                expanded,
                name: node.getGuiName() ?? '',
                value: node.getGuiValue() ?? '',
                lockEnabled: node.isRootInstance ?? false,
                locked: node.isLocked ?? false,
            };
            if (this._dataProvider.isPinsOnly(node)) {
                row.pinsOnly = true;
            }
            if (expanded && this._dataProvider.isFilterActive) {
                row.filterExpansion = this._dataProvider.isShowingAllChildrenDuringFilter(node) ? 'all' : 'filtered';
            }
            if (depth > 0) {
                let target = this._pinTargets.get(node);
                if (target === undefined) {
                    target = ++this._lastPinTarget;
                    this._pinTargets.set(node, target);
                }
                row.pinTarget = target;
                row.pinned = node.isPinned ?? false;
            }
            if (node.info) {
                row.tooltipInfo = node.info;
            }
            if (hasChildren) {
                // Use the model so collapsed and filtered children appear in the hover.
                const entries = children.map(child => ({
                    child,
                    label: child.getGuiName()?.trim() ?? '',
                    value: child.getGuiValue()?.trim() ?? '',
                }));
                const hasValues = entries.some(({ value }) => value);
                const preview = entries
                    .filter(({ child, label, value }) => value || (label && (!hasValues || !child.hasGuiChildren())))
                    .map(({ label, value }) => ({ label, value }));
                if (preview.length > 0) {
                    row.tooltipChildren = preview;
                }
            }
            result.push(row);
            if (expanded) {
                const visibleChildren = this._dataProvider.getChildren(node);
                result.push(...this.serializeNodes(visibleChildren, depth + 1, rendered));
            }
        }
        return result;
    }

    /* ------------------------------------------------------------------ */
    /*  HTML shell                                                        */
    /* ------------------------------------------------------------------ */

    private buildShell(cspSource: string, codiconCssUri: string, styleUri: string, scriptUri: string): string {
        return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${cspSource}; script-src ${cspSource}; font-src ${cspSource};">
<link rel="stylesheet" href="${codiconCssUri}">
<link rel="stylesheet" href="${styleUri}">
</head>
<body>
<div id="root"></div>
<script src="${scriptUri}"></script>
</body>
</html>`;
    }

    /* ------------------------------------------------------------------ */
    /*  Message handling                                                   */
    /* ------------------------------------------------------------------ */

    private handleMessage(msg: WebviewToHostMessage): void {
        switch (msg.type) {
            case 'context': {
                this.clearMenu();
                const node = this.renders.get(msg.revision)?.get(msg.id);
                if (node && typeof msg.invocation === 'string') {
                    this.pendingMenu = { invocation: msg.invocation, id: msg.id, node };
                    this.expiry = setTimeout(() => this.clearMenu(), 60_000);
                }
                break;
            }
            case 'rendered':
                if (msg.revision === this.inFlight) {
                    this.inFlight = undefined;
                    if (this.dirty) this.render();
                }
                break;
            case 'layout': {
                if (typeof msg.session !== 'string' || !Number.isFinite(msg.at) || msg.at <= this.discardLayoutBefore
                    || !isViewerState(msg.layout)) break;
                const { selected, columnWidth, scrollTop } = msg.layout;
                const patch = {
                    ...(selected !== undefined && { selected }),
                    ...(columnWidth !== undefined && { columnWidth }),
                    ...(scrollTop !== undefined && { scrollTop }),
                };
                if (msg.session === this.session) this.layout = { ...this.layout, ...patch };
                this.onLayout?.(msg.session, patch, Math.min(msg.at, performance.timeOrigin + performance.now()));
                break;
            }
            case 'ready':
                this.connected = true;
                this.inFlight = undefined;
                this.sendLayout = true;
                // The React app has mounted — send the current data so it isn't missed.
                componentViewerLogger.debug('[WebviewProvider] Webview ready, sending initial data');
                this.render();
                break;
            case 'toggle':
                this.onToggle?.(msg.id);
                break;
            case 'pin': {
                const node = this._dataProvider.getNode(msg.id);
                if (node && this._pinTargets.get(node) === msg.target && typeof msg.target === 'number') {
                    const branchesChanged = this._dataProvider.togglePin(node);
                    this.onPinChanged?.(branchesChanged);
                }
                break;
            }
            case 'lock':
                componentViewerLogger.debug(`[WebviewProvider] Lock: id=${msg.id}`);
                this.onLock?.(msg.id);
                break;
        }
    }
}
