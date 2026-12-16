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
import type { BranchState, ViewerState } from './component-view-state';
import { perf } from './stats-config';


export class ComponentViewerTreeDataProvider {
    private readonly _onDidChangeTreeData = new vscode.EventEmitter<void>();
    public readonly onDidChangeTreeData = this._onDidChangeTreeData.event;
    private _roots: ScvdGuiInterface[] = [];
    private _expandedIds = new Set<string>();
    private _pinsOnlyIds = new Set<string>();
    private _nodesById = new Map<string, ScvdGuiInterface>();
    private readonly idsByStateKey = new Map<string, string>();
    private readonly _parentById: Map<string, ScvdGuiInterface> = new Map();
    private _filter: ComponentViewerFilter | undefined;
    private _pinPaths = new WeakSet<ScvdGuiInterface>();
    private _filterPaths = new WeakSet<ScvdGuiInterface>();
    private _savedExpandedIds: Set<string> | undefined;
    private _collapsedDuringFilter = new Set<string>();
    private _showAllChildrenDuringFilter = new Set<string>();
    private _filterAutoExpandSuppressed = false;

    public get filter(): ComponentViewerFilter | undefined {
        return this._filter;
    }

    private savedKey(id: string): string | undefined {
        return this._nodesById.get(id)?.stateKey;
    }

    public runtimeId(key: string): string | undefined {
        return this.idsByStateKey.get(key);
    }

    public branchState(): BranchState {
        const keys = (ids: Set<string>) => Array.from(ids, id => this.savedKey(id)).filter(key => key !== undefined);
        return {
            expanded: keys(this._expandedIds),
            ...(this._savedExpandedIds && { beforeFilter: keys(this._savedExpandedIds) }),
            pinsOnly: keys(this._pinsOnlyIds),
            closed: keys(this._collapsedDuringFilter),
            showAll: keys(this._showAllChildrenDuringFilter),
            suppressAutoExpand: this._filterAutoExpandSuppressed,
            ...(this._filter && { filter: this._filter }),
        };
    }

    public pinnedKeys(): string[] {
        return Array.from(this._nodesById.values())
            .flatMap(node => node.isPinned && node.stateKey !== undefined ? [node.stateKey] : []);
    }

    public restoreState(state: ViewerState): void {
        const branch = state.branches;
        const ids = (keys?: string[]) => new Set(keys?.map(key => this.runtimeId(key)).filter(id => id !== undefined));
        this._filter = branch?.filter;
        this._expandedIds = ids(branch?.expanded);
        this._savedExpandedIds = branch?.beforeFilter ? ids(branch.beforeFilter) : undefined;
        this._pinsOnlyIds = ids(branch?.pinsOnly);
        this._collapsedDuringFilter = ids(branch?.closed);
        this._showAllChildrenDuringFilter = ids(branch?.showAll);
        this._filterAutoExpandSuppressed = branch?.suppressAutoExpand ?? false;
        this.pruneMissingRows();
        const pins = new Set(state.pins);
        for (const node of this._nodesById.values()) {
            node.isPinned = node.stateKey !== undefined && pins.has(node.stateKey);
        }

        this.rebuildVisibility();
        this.refresh();
    }

    /** Capture the filter and branch overrides before the first live edit in a dialog. */
    public captureFilterState(): () => void {
        const filter = this._filter;
        const expanded = new Set(this._expandedIds);
        const savedExpanded = this._savedExpandedIds && new Set(this._savedExpandedIds);
        const pinsOnly = new Set(this._pinsOnlyIds);
        const collapsed = new Set(this._collapsedDuringFilter);
        const showAll = new Set(this._showAllChildrenDuringFilter);
        const suppressAutoExpand = this._filterAutoExpandSuppressed;
        return () => {
            this._filter = filter;
            this._expandedIds = expanded;
            this._pinsOnlyIds = pinsOnly;
            this._savedExpandedIds = savedExpanded;
            this._collapsedDuringFilter = collapsed;
            this._showAllChildrenDuringFilter = showAll;
            this._filterAutoExpandSuppressed = suppressAutoExpand;
            this.pruneMissingRows();

            this.rebuildVisibility();
            this.refresh();
        };
    }

    public setFilter(filter: ComponentViewerFilter | undefined): void {
        this._filter = filter?.kind === 'text' && !filter.text ? undefined : filter;
        this._collapsedDuringFilter.clear();
        for (const id of this._showAllChildrenDuringFilter) {
            this._expandedIds.delete(id);
        }
        this._showAllChildrenDuringFilter.clear();
        this._filterAutoExpandSuppressed = false;
        if (!this.isFilterActive) {
            if (this._savedExpandedIds !== undefined) {
                this._expandedIds = this._savedExpandedIds;
            }
            this._savedExpandedIds = undefined;
        } else if (this._savedExpandedIds === undefined) {
            this._savedExpandedIds = this._expandedIds;
            this._expandedIds = new Set();
        }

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
            const children = node.getGuiChildren();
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
            || (filter.kind === 'field'
                && element.getGuiChildren().some(child => !child.hasGuiChildren() && matchesFilter(child, filter)));
    }

    private hasPinnedDescendants(node: ScvdGuiInterface): boolean {
        return node.getGuiChildren().some(child => this._pinPaths.has(child));
    }

    private hasFilteredChildren(node: ScvdGuiInterface): boolean {
        return node.getGuiChildren().some(child => this._filterPaths.has(child));
    }

    public getNode(id: string): ScvdGuiInterface | undefined {
        return this._nodesById.get(id);
    }

    public togglePin(node: ScvdGuiInterface): boolean {
        const id = node.getGuiId();
        if (id === undefined || this.getNode(id) !== node || !this._parentById.has(id)) {
            return false;
        }
        const partialBranches = this._pinsOnlyIds.size;
        node.isPinned = !node.isPinned;
        this.rebuildVisibility();
        this.refresh();
        return this._pinsOnlyIds.size !== partialBranches;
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

    public getChildren(element?: ScvdGuiInterface): ScvdGuiInterface[] {
        const perfStartTime = perf?.startUi() ?? 0;
        if (!element) {
            const roots = this.isFilterActive
                ? this._roots.filter(root => this._filterPaths.has(root))
                : this._roots;
            perf?.endGetChildren(perfStartTime);
            return roots;
        }

        const children = element.getGuiChildren();
        let visibleChildren = children;
        if (this.isFilterActive && !this.isShowingAllChildrenDuringFilter(element)) {
            visibleChildren = children.filter(child => this._filterPaths.has(child));
        } else if (!this.isFilterActive && this.isInPinsOnlyBranch(element)) {
            visibleChildren = children.filter(child => this._pinPaths.has(child));
        }
        perf?.endGetChildren(perfStartTime);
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
        for (const [id, node] of this._nodesById) {
            if (!node.hasGuiChildren()) continue;
            this._expandedIds.add(id);
            if (this.isFilterActive && !this.hasFilteredChildren(node)) this._showAllChildrenDuringFilter.add(id);
        }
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

        this.refresh();
    }

    public setRoots(roots: ScvdGuiInterface[] = []): void {
        // Pin clicks can arrive during an asynchronous evaluation. Use the last
        // published model at the instant we commit the completed revision.
        const previous = this._nodesById;
        this._roots = roots;
        this._nodesById = new Map();
        this.idsByStateKey.clear();
        this._parentById.clear();
        this.indexNodes(roots, previous);
        this.pruneMissingRows();
        this.rebuildVisibility();
        this.refresh();
    }

    private pruneMissingRows(): void {
        for (const ids of [this._expandedIds, this._savedExpandedIds, this._pinsOnlyIds,
            this._collapsedDuringFilter, this._showAllChildrenDuringFilter]) {
            if (!ids) continue;
            for (const id of ids) {
                if (!this._nodesById.get(id)?.hasGuiChildren()) ids.delete(id);
            }
        }
    }

    public clear(): void {
        this.setRoots();
    }

    public refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    private indexNodes(nodes: ScvdGuiInterface[], previous: ReadonlyMap<string, ScvdGuiInterface>, parent?: ScvdGuiInterface): void {
        for (const node of nodes) {
            const id = node.getGuiId();
            if (id !== undefined) {
                if (previous.get(id)?.isPinned) node.isPinned = true;
                this._nodesById.set(id, node);
                if (node.stateKey !== undefined) {
                    this.idsByStateKey.set(node.stateKey, id);
                }
                if (parent) {
                    this._parentById.set(id, parent);
                }
            }
            if (node.hasGuiChildren()) {
                this.indexNodes(node.getGuiChildren(), previous, node);
            }
        }
    }
}
