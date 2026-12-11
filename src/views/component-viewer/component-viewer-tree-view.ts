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


import * as vscode from 'vscode';
import { ComponentViewerFilter, matchesFilter } from './component-viewer-filter';
import { ScvdGuiInterface } from './model/scvd-gui-interface';
import { perf } from './stats-config';


export class ComponentViewerTreeDataProvider implements vscode.TreeDataProvider<ScvdGuiInterface> {
    private readonly _onDidChangeTreeData = new vscode.EventEmitter<ScvdGuiInterface | void>();
    public readonly onDidChangeTreeData = this._onDidChangeTreeData.event;
    private _roots: ScvdGuiInterface[] = [];
    private _expandedIds = new Set<string>();
    private readonly _pinsOnlyIds = new Set<string>();
    private readonly _nodesById = new Map<string, ScvdGuiInterface>();
    private readonly _parentById: Map<string, ScvdGuiInterface> = new Map();
    private _filter: ComponentViewerFilter | undefined;
    private _pinPaths = new WeakSet<ScvdGuiInterface>();
    private _filterPaths = new WeakSet<ScvdGuiInterface>();
    private _idGeneration: number = 0;
    private _savedExpandedIds: Set<string> | undefined;
    private _collapsedDuringFilter = new Set<string>();
    private _showAllChildrenDuringFilter = new Set<string>();
    private _filterAutoExpandSuppressed = false;

    constructor () {
    }

    public get filterPattern(): string | undefined {
        return this._filter?.kind === 'text' ? this._filter.text : undefined;
    }

    public get filter(): ComponentViewerFilter | undefined {
        return this._filter;
    }

    /** Capture the filter and branch overrides before the first live edit in a dialog. */
    public captureFilterState(): () => void {
        const filter = this._filter;
        const expanded = new Set(this._expandedIds);
        const savedExpanded = this._savedExpandedIds && new Set(this._savedExpandedIds);
        const collapsed = new Set(this._collapsedDuringFilter);
        const showAll = new Set(this._showAllChildrenDuringFilter);
        const suppressAutoExpand = this._filterAutoExpandSuppressed;
        return () => {
            this._filter = filter;
            this._expandedIds = expanded;
            this._savedExpandedIds = savedExpanded;
            this._collapsedDuringFilter = collapsed;
            this._showAllChildrenDuringFilter = showAll;
            this._filterAutoExpandSuppressed = suppressAutoExpand;
            this._idGeneration++;
            this.rebuildVisibility();
            this.refresh();
        };
    }

    /**
     * Set a filter pattern. When set, only nodes (and their ancestors)
     * whose name or value contains the pattern (case-insensitive) are shown.
     * Pass undefined or empty string to clear the filter.
     */
    public setFilter(pattern: string | undefined, restoreExpandedState = true): void {
        this.setFilterQuery(pattern ? { kind: 'text', text: pattern } : undefined, restoreExpandedState);
    }

    public setFilterQuery(filter: ComponentViewerFilter | undefined, restoreExpandedState = true): void {
        this._filter = filter;
        this._collapsedDuringFilter.clear();
        for (const id of this._showAllChildrenDuringFilter) {
            this._expandedIds.delete(id);
        }
        this._showAllChildrenDuringFilter.clear();
        this._filterAutoExpandSuppressed = false;
        if (!this.isFilterActive) {
            if (restoreExpandedState && this._savedExpandedIds !== undefined) {
                this._expandedIds = this._savedExpandedIds;
            }
            this._savedExpandedIds = undefined;
        } else if (this._savedExpandedIds === undefined) {
            this._savedExpandedIds = this._expandedIds;
            this._expandedIds = new Set();
        }
        this._idGeneration++;
        this.rebuildVisibility();
        this.refresh();
    }

    public get isFilterActive(): boolean {
        return this._filter !== undefined;
    }

    public get hasRoots(): boolean {
        return this._roots.length > 0;
    }

    private rebuildVisibility(): void {
        this._pinPaths = new WeakSet();
        this._filterPaths = new WeakSet();
        const filter = this._filter;
        const visit = (node: ScvdGuiInterface): void => {
            const children = node.getGuiChildren() ?? [];
            children.forEach(visit);
            if (node.isPinned || children.some(child => this._pinPaths.has(child))) {
                this._pinPaths.add(node);
            }
            if (filter && (node.isPinned || matchesFilter(node, filter) || children.some(child => this._filterPaths.has(child)))) {
                this._filterPaths.add(node);
            }
        };
        this._roots.forEach(visit);
        for (const id of this._pinsOnlyIds) {
            const node = this._nodesById.get(id);
            if (node && !this.hasPinnedDescendants(node)) {
                this._pinsOnlyIds.delete(id);
                (this._savedExpandedIds ?? this._expandedIds).add(id);
            }
        }
    }

    public onWillStopSession(sessionId: string): void {
        const prefix = sessionId + '/';
        for (const ids of [this._expandedIds, this._savedExpandedIds, this._pinsOnlyIds,
            this._collapsedDuringFilter, this._showAllChildrenDuringFilter]) {
            for (const id of ids ?? []) {
                if (id.startsWith(prefix)) {
                    ids?.delete(id);
                }
            }
        }
    }

    public setElementExpanded(element: ScvdGuiInterface, expanded: boolean): void {
        const elementId = element.getGuiId();
        if (elementId === undefined) {
            return;
        }
        this.setExpanded(elementId, expanded && element.hasGuiChildren());
        if (this.isFilterActive) {
            this._onDidChangeTreeData.fire(element);
        }
    }

    private setExpanded(id: string, expanded: boolean): void {
        if (expanded) {
            this._expandedIds.add(id);
            this._collapsedDuringFilter.delete(id);
            const node = this.getNode(id);
            // Skip the filtered open state when it would show an empty branch.
            if (this.isFilterActive && node && !this.hasFilteredChildren(node)) {
                this._showAllChildrenDuringFilter.add(id);
            }
        } else {
            this._expandedIds.delete(id);
            if (this.isFilterActive) {
                this._collapsedDuringFilter.add(id);
                this._showAllChildrenDuringFilter.delete(id);
            }
        }
        if (!this.isFilterActive) {
            this._pinsOnlyIds.delete(id);
        }
    }

    /**
     * Check whether a given element is currently in the "expanded" set.
     * Used by the webview renderer to decide whether to recurse into children.
     */
    public isExpanded(element: ScvdGuiInterface): boolean {
        const elementId = element.getGuiId();
        if (this.isFilterActive) {
            if (elementId !== undefined && this._collapsedDuringFilter.has(elementId)) {
                return false;
            }
            return (elementId !== undefined && this._expandedIds.has(elementId))
                || (!this._filterAutoExpandSuppressed && this.hasFilteredChildren(element));
        }
        return elementId !== undefined && (this._expandedIds.has(elementId) || this.isPinsOnly(element));
    }

    public isPinsOnly(element: ScvdGuiInterface): boolean {
        const id = element.getGuiId();
        return !this.isFilterActive && id !== undefined && this._pinsOnlyIds.has(id);
    }

    public isShowingAllChildrenDuringFilter(element: ScvdGuiInterface): boolean {
        const filter = this._filter;
        const id = element.getGuiId();
        if (!filter || id === undefined || !this.isExpanded(element)) {
            return false;
        }
        return this._showAllChildrenDuringFilter.has(id) || !!element.isPinned || matchesFilter(element, filter)
            || (filter.kind === 'field' && element.getGuiChildren().some(child => matchesFilter(child, filter)));
    }

    private hasPinnedDescendants(node: ScvdGuiInterface): boolean {
        return (node.getGuiChildren() ?? []).some(child => this._pinPaths.has(child));
    }

    private hasFilteredChildren(node: ScvdGuiInterface): boolean {
        return (node.getGuiChildren() ?? []).some(child => this._filterPaths.has(child));
    }

    public getNode(id: string): ScvdGuiInterface | undefined {
        return this._nodesById.get(id);
    }

    public togglePin(node: ScvdGuiInterface): void {
        const id = node.getGuiId();
        if (id === undefined || this.getNode(id) !== node || !this._parentById.has(id)) {
            return;
        }
        node.isPinned = !node.isPinned;
        this.rebuildVisibility();
        this.refresh();
    }

    public toggleById(id: string): void {
        const node = this.getNode(id);
        if (!node?.hasGuiChildren()) {
            return;
        }
        const expanded = this.isExpanded(node);
        if (this.isFilterActive && expanded && !this.isShowingAllChildrenDuringFilter(node)) {
            this._expandedIds.add(id);
            this._showAllChildrenDuringFilter.add(id);
        } else if (!this.isFilterActive && expanded && !this.isPinsOnly(node) && this.hasPinnedDescendants(node)) {
            this._expandedIds.delete(id);
            this._pinsOnlyIds.add(id);
            this.openPinnedPaths(node);
        } else {
            this.setExpanded(id, !expanded);
        }
        this.refresh();
    }

    private openPinnedPaths(node: ScvdGuiInterface): void {
        for (const child of node.getGuiChildren()) {
            const id = child.getGuiId();
            if (id !== undefined && this.hasPinnedDescendants(child)) {
                this._expandedIds.add(id);
                this.openPinnedPaths(child);
            }
        }
    }

    public getTreeItem(element: ScvdGuiInterface): vscode.TreeItem {
        const perfStartTime = perf?.startUi() ?? 0;
        const treeItemLabel = element.getGuiName() ?? 'UNKNOWN';
        const guiId = element.getGuiId();
        const treeItem = new vscode.TreeItem(treeItemLabel);
        const hasChildren = element.hasGuiChildren();
        if (hasChildren) {
            treeItem.collapsibleState = this.isExpanded(element)
                ? vscode.TreeItemCollapsibleState.Expanded
                : vscode.TreeItemCollapsibleState.Collapsed;
        } else {
            treeItem.collapsibleState = vscode.TreeItemCollapsibleState.None;
            if (guiId !== undefined) {
                this._expandedIds.delete(guiId);
            }
        }
        // Needs fixing, getGuiValue() for ScvdNode returns 0 when undefined
        treeItem.description = element.getGuiValue() ?? '';
        let intermediateContextValue = '';
        if (element.isRootInstance) {
            intermediateContextValue = 'parentInstance';
        }

        treeItem.contextValue = element.isLocked ? `locked.${intermediateContextValue}` : intermediateContextValue;
        if (guiId !== undefined) {
            // Use a generation-tagged ID so VS Code treats nodes as new and
            // respects our collapsibleState instead of using its cached state.
            treeItem.id = this._idGeneration > 0
                ? `${this._idGeneration}/${guiId}`
                : guiId;
        }
        perf?.endUi(perfStartTime, 'treeViewGetTreeItemMs', 'treeViewGetTreeItemCalls');
        return treeItem;
    }

    /**
     * Called by VS Code to lazily populate tooltip details for tree items.
     */
    public resolveTreeItem(item: vscode.TreeItem, element: ScvdGuiInterface): vscode.ProviderResult<vscode.TreeItem> {
        const perfStartTime = perf?.startUi() ?? 0;
        const guiName = element.getGuiName();
        const guiValue = element.getGuiValue();
        if (guiName && guiValue) {
            const tooltip = new vscode.MarkdownString(`**${guiName}**  \n${guiValue}`);
            tooltip.supportHtml = true;
            item.tooltip = tooltip;
        } else if (guiName) {
            item.tooltip = new vscode.MarkdownString(`**${guiName}**`);
        } else if(guiValue) {
            item.tooltip = guiValue;
        } else {
            item.tooltip = undefined;
        }
        perf?.endUi(perfStartTime, 'treeViewResolveItemMs', 'treeViewResolveItemCalls');
        return item;
    }

    public getChildren(element?: ScvdGuiInterface): ScvdGuiInterface[] {
        const perfStartTime = perf?.startUi() ?? 0;
        if (!element) {
            const roots = this.isFilterActive
                ? this._roots.filter(root => this._filterPaths.has(root))
                : this._roots;
            perf?.endUi(perfStartTime, 'treeViewGetChildrenMs', 'treeViewGetChildrenCalls');
            return roots;
        }

        const children = element.getGuiChildren() ?? [];
        let visibleChildren = children;
        if (this.isFilterActive && !this.isShowingAllChildrenDuringFilter(element)) {
            visibleChildren = children.filter(child => this._filterPaths.has(child));
        } else if (!this.isFilterActive && this.isInPinsOnlyBranch(element)) {
            visibleChildren = children.filter(child => this._pinPaths.has(child));
        }
        perf?.endUi(perfStartTime, 'treeViewGetChildrenMs', 'treeViewGetChildrenCalls');
        return visibleChildren;
    }

    private isInPinsOnlyBranch(element: ScvdGuiInterface): boolean {
        if (this._pinsOnlyIds.size === 0) {
            return false;
        }
        let node: ScvdGuiInterface | undefined = element;
        while (node) {
            if (this.isPinsOnly(node)) {
                return true;
            }
            if (node.isPinned) {
                return false;
            }
            node = this._parentById.get(node.getGuiId() ?? '');
        }
        return false;
    }

    /**
     * Required by {@link vscode.TreeView.reveal} to resolve the tree path to an element.
     * Uses a cached childId → parent index for fast lookup, with a recursive fallback.
     */
    public getParent(element: ScvdGuiInterface): ScvdGuiInterface | undefined {
        const targetId = element.getGuiId();
        if (targetId === undefined) {
            return undefined;
        }
        const cachedParent = this._parentById.get(targetId);
        if (cachedParent !== undefined) {
            return cachedParent;
        }
        return this.findParentInTree(this._roots, targetId);
    }

    /**
     * Recursively collects all elements that have children, for use with
     * {@link vscode.TreeView.reveal} to expand the whole tree.
     */
    public getAllCollapsibleElements(): ScvdGuiInterface[] {
        const result: ScvdGuiInterface[] = [];
        this.collectCollapsibleElements(this._roots, result);
        return result;
    }

    /**
     * Marks every collapsible element as expanded and fires a single
     * {@link refresh} so the tree re-renders once instead of per-node.
     */
    public expandAllElements(): void {
        this._filterAutoExpandSuppressed = false;
        this._collapsedDuringFilter.clear();
        this._showAllChildrenDuringFilter.clear();
        if (!this.isFilterActive) {
            this._pinsOnlyIds.clear();
        }
        this.markAllExpanded();
        // Increment generation so tree item IDs change, forcing VS Code to
        // treat nodes as new and respect our Expanded collapsibleState.
        this._idGeneration++;
        this.refresh();
    }

    public collapseAllElements(): void {
        this._expandedIds.clear();
        if (this.isFilterActive) {
            this._filterAutoExpandSuppressed = true;
            this._collapsedDuringFilter.clear();
            this._showAllChildrenDuringFilter.clear();
        } else {
            this._pinsOnlyIds.clear();
        }
        this._idGeneration++;
        this.refresh();
    }

    private markAllExpanded(): void {
        for (const element of this.getAllCollapsibleElements()) {
            const elementId = element.getGuiId();
            if (elementId !== undefined) {
                this._expandedIds.add(elementId);
            }
        }
    }

    public setRoots(roots: ScvdGuiInterface[] = []): void {
        this.logUiPerf();
        this._roots = roots;
        this._nodesById.clear();
        this._parentById.clear();
        this.indexNodes(roots);
        this.rebuildVisibility();
        this.refresh();
    }

    public clear(): void {
        this.setRoots();
    }

    public refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    private collectCollapsibleElements(elements: ScvdGuiInterface[], result: ScvdGuiInterface[]): void {
        for (const element of elements) {
            if (element.hasGuiChildren()) {
                result.push(element);
                const children = element.getGuiChildren() || [];
                this.collectCollapsibleElements(children, result);
            }
        }
    }

    private indexNodes(nodes: ScvdGuiInterface[], parent?: ScvdGuiInterface): void {
        for (const node of nodes) {
            const id = node.getGuiId();
            if (id !== undefined) {
                this._nodesById.set(id, node);
                if (parent) {
                    this._parentById.set(id, parent);
                }
            }
            if (node.hasGuiChildren()) {
                this.indexNodes(node.getGuiChildren() ?? [], node);
            }
        }
    }

    private findParentInTree(elements: ScvdGuiInterface[], targetId: string): ScvdGuiInterface | undefined {
        for (const element of elements) {
            if (element.hasGuiChildren()) {
                const children = element.getGuiChildren();
                for (const child of children) {
                    if (child.getGuiId() === targetId) {
                        return element;
                    }
                }
                const found = this.findParentInTree(children, targetId);
                if (found !== undefined) {
                    return found;
                }
            }
        }
        return undefined;
    }

    private logUiPerf(): void {
        perf?.captureUiSummary();
    }
}
