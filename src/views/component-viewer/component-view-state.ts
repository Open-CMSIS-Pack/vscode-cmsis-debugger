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

import type { ComponentViewerFilter } from './component-viewer-filter';

export interface BranchState {
    expanded: string[];
    beforeFilter?: string[];
    pinsOnly: string[];
    closed: string[];
    showAll: string[];
    suppressAutoExpand: boolean;
    filter?: ComponentViewerFilter;
}

export interface ViewerState {
    branches?: BranchState;
    pins?: string[];
    periodic?: boolean;
    selected?: string | null;
    scrollTop?: number;
    columnWidth?: string;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStrings(value: unknown): value is string[] {
    return Array.isArray(value) && value.every(item => typeof item === 'string');
}

function isFilter(value: unknown): boolean {
    return isRecord(value) && (value.kind === 'text' && typeof value.text === 'string'
        || value.kind === 'field' && typeof value.label === 'string' && typeof value.value === 'string');
}

function isBranches(value: unknown): boolean {
    return isRecord(value) && isStrings(value.expanded) && isStrings(value.pinsOnly)
        && isStrings(value.closed) && isStrings(value.showAll) && typeof value.suppressAutoExpand === 'boolean'
        && (value.beforeFilter === undefined || isStrings(value.beforeFilter))
        && (value.filter === undefined || isFilter(value.filter));
}

export function isViewerState(value: unknown): value is ViewerState {
    return isRecord(value) && (value.branches === undefined || isBranches(value.branches))
        && (value.pins === undefined || isStrings(value.pins))
        && (value.periodic === undefined || typeof value.periodic === 'boolean')
        && (value.selected === undefined || value.selected === null || typeof value.selected === 'string')
        && (value.scrollTop === undefined || typeof value.scrollTop === 'number' && Number.isFinite(value.scrollTop) && value.scrollTop >= 0)
        && (value.columnWidth === undefined || typeof value.columnWidth === 'string' && /^\d{1,3}%$|^\d{1,3}\.\d{1,20}%$/.test(value.columnWidth));
}
