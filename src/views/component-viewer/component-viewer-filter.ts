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
// generated with AI

import type { ScvdGuiInterface } from './model/scvd-gui-interface';

export type ComponentViewerFilter = { kind: 'text'; text: string } | { kind: 'field'; label: string; value: string };

export function matchesFilter(node: ScvdGuiInterface, filter: ComponentViewerFilter): boolean {
    const name = (node.getGuiName() ?? '').toLowerCase();
    const value = (node.getGuiValue() ?? '').toLowerCase();
    if (filter.kind === 'field') {
        return name === filter.label.toLowerCase() && value === filter.value.toLowerCase();
    }
    const text = filter.text.toLowerCase();
    return name.includes(text) || value.includes(text);
}

interface FilterSuggestion {
    label: string;
    description: string;
    filter: ComponentViewerFilter;
}

interface FilterSuggestionGroup {
    label: string;
    items: FilterSuggestion[];
    hasMoreChildren?: boolean;
}

const STATUS_ENTRY = /^[a-z][a-z0-9_-]{0,23}\s+(?:[+-]?\d+|[+-]?\d+\.\d+|0x[0-9a-f]+|true|false|on|off)$/i;

function getStatusEntries(value: string): string[] {
    const entries = value.split(',').map(entry => entry.trim());
    return entries.length > 1 && entries.every(entry => STATUS_ENTRY.test(entry)) ? entries : [];
}

export function getFilterSuggestions(selected: ScvdGuiInterface, childLimit = Infinity): FilterSuggestionGroup[] {
    const rowValues: FilterSuggestionGroup = { label: 'Selected Row Values', items: [] };
    const children: FilterSuggestionGroup = { label: 'Children', items: [] };
    const seen = new Set<string>();
    const add = (group: FilterSuggestionGroup, item: FilterSuggestion, key: string): void => {
        if (!seen.has(key)) {
            group.items.push(item);
            seen.add(key);
        }
    };
    const addText = (group: FilterSuggestionGroup, text: string): void => {
        add(group, { label: text, description: 'Text', filter: { kind: 'text', text } },
            JSON.stringify(['text', text.toLowerCase()]));
    };
    const addField = (field: ScvdGuiInterface): void => {
        const label = field.getGuiName() ?? '';
        const value = field.getGuiValue() ?? '';
        if (label.trim() && value.trim()) {
            add(children, { label: `${label} = ${value}`, description: 'Label and Value', filter: { kind: 'field', label, value } },
                JSON.stringify(['field', label.toLowerCase(), value.toLowerCase()]));
        }
    };

    const value = selected.getGuiValue()?.trim();
    if (value) {
        const entries = getStatusEntries(value);
        (entries.length ? entries : [value]).forEach(text => addText(rowValues, text));
    }

    const childrenToInspect = (parent: ScvdGuiInterface): ScvdGuiInterface[] => {
        const rows = parent.getGuiChildren();
        if (rows.length <= childLimit) {
            return rows;
        }
        children.hasMoreChildren = true;
        return rows.slice(0, childLimit);
    };
    for (const child of childrenToInspect(selected)) {
        const entries = getStatusEntries(child.getGuiValue() ?? '');
        if (entries.length) {
            entries.forEach(text => addText(children, text));
        } else if (!child.hasGuiChildren()) {
            addField(child);
        }
        childrenToInspect(child).forEach(addField);
    }

    const groups = [rowValues, children].filter(group => group.items.length > 0 || group.hasMoreChildren);
    for (const group of groups) {
        group.items.sort((left, right) => left.label.localeCompare(right.label));
    }
    if (children.items.length > childLimit) {
        children.items = children.items.slice(0, childLimit);
        children.hasMoreChildren = true;
    }
    return groups;
}
