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

import React, { useLayoutEffect, useRef } from 'react';
import type { FlatRow, TooltipContent } from './types';
import { buildRowTooltip } from './tree-row-tooltip';

interface TreeRowProps {
    row: FlatRow;
    lockable: boolean;
    lockTooltip: string;
    unlockTooltip: string;
    selected: boolean;
    onToggle: (id: string) => void;
    onPin: (id: string, target: number) => void;
    onLock: (id: string) => void;
    onSelect: (id: string) => void;
    onTooltipEnter: (content: TooltipContent, e: React.MouseEvent) => void;
    onTooltipLeave: () => void;
}

const INDENT_PX = 16;

function TreeRowInner({ row, lockable, lockTooltip, unlockTooltip, selected, onToggle, onPin, onLock, onSelect, onTooltipEnter, onTooltipLeave }: TreeRowProps): React.ReactElement {
    const indent = row.depth * INDENT_PX;
    const cellNameRef = useRef<HTMLTableCellElement>(null);

    useLayoutEffect(() => {
        if (cellNameRef.current) {
            cellNameRef.current.style.paddingLeft = `${indent + 4}px`;
        }
    }, [indent]);

    const rowClasses = ['row'];
    if (row.expanded) { rowClasses.push('expanded'); }
    if (lockable && row.locked) { rowClasses.push('locked'); }
    if (selected) { rowClasses.push('selected'); }

    function handleMouseEnter(e: React.MouseEvent) {
        const tooltip = buildRowTooltip(row);
        if (tooltip) {
            onTooltipEnter(tooltip, e);
        }
    }

    function handleRowClick() {
        onSelect(row.id);
    }

    function handleToggleClick(e: React.MouseEvent) {
        e.stopPropagation();
        onToggle(row.id);
    }

    function handleLockClick(e: React.MouseEvent) {
        e.stopPropagation();
        onLock(row.id);
    }

    function handlePinClick(e: React.MouseEvent) {
        e.stopPropagation();
        if (row.pinTarget !== undefined) {
            onPin(row.id, row.pinTarget);
        }
    }

    const partiallyExpanded = row.pinsOnly || row.filterExpansion === 'filtered';
    let toggleLabel = row.expanded ? 'Collapse' : 'Expand';
    let toggleTitle: string | undefined;
    if (row.pinsOnly) {
        toggleTitle = 'Pins only';
        toggleLabel = 'Collapse pinned rows';
    } else if (row.filterExpansion === 'filtered') {
        toggleTitle = 'Filtered results';
        toggleLabel = 'Show all children';
    } else if (row.filterExpansion === 'all') {
        toggleTitle = 'All children';
    }

    const toggle = row.hasChildren
        ? (
            <button
                type="button"
                className={partiallyExpanded ? 'toggle partially-expanded' : 'toggle'}
                title={toggleTitle}
                aria-label={toggleLabel}
                aria-expanded={row.expanded}
                onClick={handleToggleClick}
            >
                <i className={`codicon ${row.expanded ? 'codicon-chevron-down' : 'codicon-chevron-right'}`} />
            </button>
        )
        : <span className="toggle-placeholder" />;

    const showLock = lockable && row.lockEnabled;
    const lockBtn = showLock
        ? row.locked
            ? (
                <span className="lock-btn" title={unlockTooltip} onClick={handleLockClick}>
                    <i className="codicon codicon-lock lock-icon-default" />
                    <i className="codicon codicon-unlock lock-icon-hover" />
                </span>
            )
            : (
                <span className="lock-btn" title={lockTooltip} onClick={handleLockClick}>
                    <i className="codicon codicon-lock" />
                </span>
            )
        : null;

    const pinLabel = row.pinned ? 'Unpin' : 'Pin';
    const pinBtn = row.pinTarget !== undefined && (
        <button
            type="button"
            className="lock-btn pin-btn"
            title={pinLabel}
            aria-label={pinLabel}
            aria-pressed={row.pinned ?? false}
            onClick={handlePinClick}
        >
            <i className={`codicon ${row.pinned ? 'codicon-pinned' : 'codicon-pin'}`} />
        </button>
    );

    return (
        <tr
            className={rowClasses.join(' ')}
            data-row-id={row.id}
            onClick={handleRowClick}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={onTooltipLeave}
        >
            <td className="cell-name" ref={cellNameRef}>
                {toggle}<span className="name">{row.name}</span>
            </td>
            <td className="cell-value">
                {row.value}{lockBtn}{pinBtn}
            </td>
        </tr>
    );
}

export const TreeRow = React.memo(TreeRowInner);
