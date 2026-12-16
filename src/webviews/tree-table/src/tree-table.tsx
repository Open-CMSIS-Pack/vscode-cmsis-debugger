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

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FlatRow, HostToWebviewMessage, TooltipContent, WebviewToHostMessage } from './types';
import { TreeRow } from './tree-row';
import { MAX_TOOLTIP_TEXT_LINES } from './tree-row-tooltip';

export interface VsCodeApi {
    postMessage(msg: WebviewToHostMessage): void;
    getState(): Record<string, unknown> | undefined;
    setState(state: Record<string, unknown>): void;
}

type ViewState = 'loading' | 'empty' | 'data';

interface TreeTableProps {
    vscodeApi: VsCodeApi;
}

function getSelectedText(): string | undefined {
    const text = window.getSelection()?.toString();
    return text && text.trim().length > 0 ? text : undefined;
}

function buildVscodeContext(row: FlatRow, copyText: string, invocation: string): string {
    const rowCopyText = row.value ? `${row.name}\t${row.value}` : row.name;
    return JSON.stringify({
        rowId: row.id, invocation,
        copyText,
        copyRowText: rowCopyText,
        hasCopyText: Boolean(copyText),
        hasRowValue: Boolean(row.value),
        hasRowChildren: row.hasChildren,
        isRowLockable: Boolean(row.lockEnabled),
        isRowLocked: Boolean(row.locked),
    });
}

export function TreeTable({ vscodeApi }: TreeTableProps): React.ReactElement {
    const suppressDefaultContextMenu = JSON.stringify({
        preventDefaultContextMenuItems: true,
    });
    const [revision, setRevision] = useState(0);
    const [session, setSession] = useState<string>();
    const currentSession = useRef<string>();
    const pendingScroll = useRef<Extract<WebviewToHostMessage, { type: 'layout' }>>();
    const scrollTimer = useRef<ReturnType<typeof setTimeout>>();
    const flushScroll = useCallback(() => {
        clearTimeout(scrollTimer.current);
        if (pendingScroll.current) vscodeApi.postMessage(pendingScroll.current);
        pendingScroll.current = undefined;
    }, [vscodeApi]);
    const legacySelectedId = useRef<string>();
    const restoredScroll = useRef<number | undefined>(undefined);
    const [rows, setRows] = useState<FlatRow[]>([]);
    const [viewState, setViewState] = useState<ViewState>('empty');
    const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
    const [lockable, setLockable] = useState(false);
    const [lockTooltip, setLockTooltip] = useState('Lock');
    const [unlockTooltip, setUnlockTooltip] = useState('Unlock');
    const [emptyMessage, setEmptyMessage] = useState('');
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const tableContainerRef = useRef<HTMLDivElement>(null);
    const pendingScrollTop = useRef<number | undefined>(undefined);
    const tooltipTimerId = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const [tooltipContent, setTooltipContent] = useState<TooltipContent | undefined>(undefined);
    const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
    const [tooltipVisible, setTooltipVisible] = useState(false);
    const tooltipRef = useRef<HTMLDivElement>(null);
    const tooltipTextRef = useRef<HTMLDivElement>(null);
    const tooltipEntriesRef = useRef<HTMLDivElement>(null);
    const tooltipEllipsisRef = useRef<HTMLDivElement>(null);

    const resetLocalViewState = useCallback(() => {
        const firstRow = tableContainerRef.current?.querySelector('tr');
        const columnCount = firstRow?.children.length ?? 2;
        const nameColWidth = `${100 / Math.max(1, columnCount)}%`;
        document.documentElement.style.setProperty('--name-col-width', nameColWidth);
        setSelectedId(undefined);
        if (scrollContainerRef.current) {
            scrollContainerRef.current.scrollTop = 0;
            scrollContainerRef.current.style.setProperty('--scroll-top', '0px');
        }
        vscodeApi.setState({});
    }, [vscodeApi]);

    // Restore state on mount and signal readiness to the extension host
    useEffect(() => {
        vscodeApi.postMessage({ type: 'ready' });
        window.addEventListener('pagehide', flushScroll);
        return () => {
            window.removeEventListener('pagehide', flushScroll);
            flushScroll();
        };
    }, [vscodeApi, flushScroll]);

    // Apply saved geometry after React commits the rows, before scroll events from
    // restoration or a shorter refreshed table can be mistaken for user edits.
    useLayoutEffect(() => {
        const container = scrollContainerRef.current;
        if (!container || viewState !== 'data') return;
        if (pendingScrollTop.current !== undefined) {
            container.scrollTop = pendingScrollTop.current;
            pendingScrollTop.current = undefined;
        }
        restoredScroll.current = container.scrollTop;
        container.style.setProperty('--scroll-top', `${container.scrollTop}px`);
    }, [revision, viewState]);

    // Listen for messages from the extension host
    useEffect(() => {
        function handleMessage(event: MessageEvent<HostToWebviewMessage>) {
            if (event.origin !== window.location.origin) {
                return;
            }

            const msg = event.data;
            if (msg.type === 'update') {
                if (currentSession.current !== msg.session) flushScroll();
                currentSession.current = msg.session;
                setSession(msg.session);
                setRevision(msg.revision);
                if (msg.layout) {
                    const legacy = vscodeApi.getState();
                    const width = msg.layout.columnWidth ?? legacy?.nameColWidth;
                    document.documentElement.style.setProperty('--name-col-width', typeof width === 'string' ? width : '50%');
                    setSelectedId(msg.layout.selected ?? undefined);
                    legacySelectedId.current = msg.session && msg.layout.selected === undefined && typeof legacy?.selectedId === 'string'
                        ? legacy.selectedId : undefined;
                    const scroll = msg.layout.scrollTop ?? legacy?.scrollTop;
                    pendingScrollTop.current = typeof scroll === 'number' ? scroll : 0;
                    if (legacy && Object.keys(legacy).length && msg.session) {
                        vscodeApi.setState({});
                        vscodeApi.postMessage({ type: 'layout', session: msg.session, at: performance.timeOrigin + performance.now(), layout: {
                            ...(typeof width === 'string' && !msg.layout.columnWidth && { columnWidth: width }),
                            ...(typeof scroll === 'number' && msg.layout.scrollTop === undefined && { scrollTop: scroll }),
                        } });
                    }
                }
                if (legacySelectedId.current !== undefined && msg.rows.length && msg.session) {
                    const selected = msg.rows.find(row => row.id === legacySelectedId.current)?.stateKey;
                    legacySelectedId.current = undefined;
                    if (selected) {
                        setSelectedId(selected);
                        vscodeApi.postMessage({ type: 'layout', session: msg.session, at: performance.timeOrigin + performance.now(), layout: { selected } });
                    }
                }
                if (msg.removedSelection !== undefined) {
                    setSelectedId(current => current === msg.removedSelection ? undefined : current);
                }
                setRows(msg.rows);
                setLockable(msg.features?.lockable ?? false);
                setLockTooltip(msg.features?.lockTooltip ?? 'Lock');
                setUnlockTooltip(msg.features?.unlockTooltip ?? 'Unlock');
                setEmptyMessage(msg.emptyMessage ?? '');
                setViewState(msg.loading ? 'loading' : msg.rows.length > 0 ? 'data' : 'empty');
                if (msg.resetViewState) {
                    resetLocalViewState();
                }
            }
        }
        window.addEventListener('message', handleMessage);
        return () => window.removeEventListener('message', handleMessage);
    }, [resetLocalViewState, flushScroll, vscodeApi]);

    useEffect(() => {
        if (revision) vscodeApi.postMessage({ type: 'rendered', revision });
    }, [revision, vscodeApi]);

    const handleToggle = useCallback((id: string) => {
        vscodeApi.postMessage({ type: 'toggle', id });
    }, [vscodeApi]);

    const handlePin = useCallback((id: string, target: number) => {
        vscodeApi.postMessage({ type: 'pin', id, target });
    }, [vscodeApi]);

    const handleLock = useCallback((id: string) => {
        vscodeApi.postMessage({ type: 'lock', id });
    }, [vscodeApi]);

    const handleSelect = useCallback((id: string) => {
        const key = rows.find(row => row.id === id)?.stateKey;
        const selected = key === selectedId ? null : key ?? null;
        setSelectedId(selected ?? undefined);
        if (session) vscodeApi.postMessage({ type: 'layout', session, at: performance.timeOrigin + performance.now(), layout: { selected } });
    }, [rows, selectedId, session, vscodeApi]);

    const handleTableContextMenu = useCallback((e: React.MouseEvent<HTMLElement>) => {
        if (!(e.target instanceof HTMLElement)) {
            return;
        }

        // Build the row's data-vscode-context lazily on right-click, just before VS Code
        // reads it for the context menu.
        const rowElement = e.target.closest<HTMLElement>('tr[data-row-id]');
        const rowId = rowElement?.dataset.rowId;
        const row = rowId !== undefined ? rows.find(row => row.id === rowId) : undefined;
        if (!rowElement || !row) {
            return;
        }
        const cellElement = e.target.closest<HTMLElement>('td');
        if (!cellElement) {
            return;
        }
        const isValueCell = cellElement?.classList.contains('cell-value') ?? false;
        const cellFallbackText = isValueCell
            ? (row.lockEnabled || !row.value ? row.name : row.value)
            : row.name;
        const copyText = getSelectedText() ?? cellFallbackText;
        const invocation = crypto.randomUUID();
        vscodeApi.postMessage({ type: 'context', invocation, revision, id: row.id });
        cellElement.setAttribute('data-vscode-context', buildVscodeContext(row, copyText, invocation));
    }, [rows, revision, vscodeApi]);

    const handleTooltipEnter = useCallback((content: TooltipContent, e: React.MouseEvent) => {
        clearTimeout(tooltipTimerId.current);
        setTooltipContent(content);
        setTooltipPos({ x: e.clientX, y: e.clientY });
        setTooltipVisible(false);
        tooltipTimerId.current = setTimeout(() => setTooltipVisible(true), 1000);
    }, []);

    const handleTooltipLeave = useCallback(() => {
        clearTimeout(tooltipTimerId.current);
        setTooltipVisible(false);
        setTooltipContent(undefined);
    }, []);

    // Fit wrapped tooltip text and position it inside the webview.
    useLayoutEffect(() => {
        const el = tooltipRef.current;
        const text = tooltipTextRef.current;
        const entries = tooltipEntriesRef.current;
        const table = entries?.querySelector('table');
        const ellipsis = tooltipEllipsisRef.current;
        if (!el || !text || !ellipsis || !tooltipContent) return;

        const fitTooltip = () => {
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            const style = window.getComputedStyle(el);
            const verticalInsets = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
                + parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
            const lineHeight = parseFloat(style.lineHeight);
            const maxHeight = MAX_TOOLTIP_TEXT_LINES * lineHeight;
            const availableHeight = vh - verticalInsets - 8;
            text.style.webkitLineClamp = '';
            if (entries) entries.hidden = false;
            const sectionGap = entries ? parseFloat(window.getComputedStyle(entries).marginTop) : 0;
            const contentHeight = text.getBoundingClientRect().height + (table?.getBoundingClientRect().height ?? 0);
            const truncated = tooltipContent.truncated || contentHeight > Math.min(maxHeight, availableHeight - sectionGap);
            ellipsis.hidden = !truncated;
            const viewportHeight = availableHeight - (truncated ? lineHeight : 0);
            const textLines = Math.floor(Math.min(maxHeight, viewportHeight) / lineHeight);
            text.style.webkitLineClamp = String(Math.max(1, textLines));

            if (entries && table) {
                const textHeight = text.getBoundingClientRect().height;
                const tableBudget = Math.min(maxHeight, viewportHeight - sectionGap) - textHeight;
                const tableTop = table.getBoundingClientRect().top;
                let fittedHeight = 0;
                // Preserve column widths while cutting the preview at a row boundary.
                for (const row of table.rows) {
                    const rowBottom = row.getBoundingClientRect().bottom - tableTop;
                    row.style.visibility = rowBottom <= tableBudget ? '' : 'hidden';
                    if (rowBottom <= tableBudget) fittedHeight = rowBottom;
                }
                entries.style.height = `${fittedHeight}px`;
                entries.hidden = fittedHeight === 0;
            }

            const rect = el.getBoundingClientRect();
            let left = tooltipPos.x + 12;
            let top = tooltipPos.y + 16;
            if (left + rect.width > vw) { left = Math.max(0, vw - rect.width - 4); }
            if (top + rect.height > vh) { top = Math.max(0, tooltipPos.y - rect.height - 8); }
            el.style.left = `${left}px`;
            el.style.top = `${top}px`;
        };
        fitTooltip();
        window.addEventListener('resize', fitTooltip);
        return () => window.removeEventListener('resize', fitTooltip);
    }, [tooltipVisible, tooltipContent, tooltipPos]);

    const handleScroll = useCallback((event: React.UIEvent<HTMLDivElement>) => {
        const container = event.currentTarget;
        const scrollTop = container.scrollTop;
        container.style.setProperty('--scroll-top', `${scrollTop}px`);
        if (session && scrollTop !== restoredScroll.current) {
            pendingScroll.current = { type: 'layout', session, at: performance.timeOrigin + performance.now(), layout: { scrollTop } };
            clearTimeout(scrollTimer.current);
            scrollTimer.current = setTimeout(flushScroll, 100);
        }
        restoredScroll.current = scrollTop;
    }, [session, flushScroll]);

    // Column resize
    const handleResizeStart = useCallback((e: React.MouseEvent) => {
        e.preventDefault();
        const scrollContainer = scrollContainerRef.current;
        if (!scrollContainer) return;
        const containerRect = scrollContainer.getBoundingClientRect();
        const containerWidth = scrollContainer.clientWidth;
        const dividerLeft = (e.currentTarget as HTMLElement).offsetLeft;
        // Preserve the cursor-to-divider offset captured at mousedown.
        const grabOffset = e.clientX - containerRect.left - dividerLeft;
        document.body.classList.add('resizing');

        const resizeSession = session;
        let finalWidth: string | undefined;
        function onMouseMove(ev: MouseEvent) {
            if (resizeSession !== currentSession.current) return;
            const newWidth = ev.clientX - containerRect.left - grabOffset;
            const clampedWidth = Math.round(Math.min(containerWidth * 0.85, Math.max(containerWidth * 0.15, newWidth)));
            const widthValue = `${(clampedWidth / containerWidth) * 100}%`;
            document.documentElement.style.setProperty('--name-col-width', widthValue);
            finalWidth = widthValue;
        }

        function onMouseUp() {
            if (resizeSession && resizeSession === currentSession.current && finalWidth) {
                vscodeApi.postMessage({ type: 'layout', session: resizeSession, at: performance.timeOrigin + performance.now(), layout: { columnWidth: finalWidth } });
            }
            document.body.classList.remove('resizing');
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
        }

        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
    }, [session, vscodeApi]);

    if (viewState === 'loading') {
        return <div className="progress-container" data-vscode-context={suppressDefaultContextMenu}><div className="progress-bar" /></div>;
    }

    return (
        <div className="tree-table" ref={tableContainerRef} data-vscode-context={suppressDefaultContextMenu}>
            <div className="scroll-container" ref={scrollContainerRef} onScroll={handleScroll}>
                {viewState === 'data' && <div className="column-resize-handle" onMouseDown={handleResizeStart} />}
                {viewState === 'empty'
                    ? emptyMessage ? <div className="empty-state">{emptyMessage}</div> : null
                    : (
                        <table>
                            <tbody onContextMenu={handleTableContextMenu}>
                                {rows.map(row => (
                                    <TreeRow
                                        key={row.id}
                                        row={row}
                                        lockable={lockable}
                                        lockTooltip={lockTooltip}
                                        unlockTooltip={unlockTooltip}
                                        selected={selectedId !== undefined && selectedId === row.stateKey}
                                        onToggle={handleToggle}
                                        onPin={handlePin}
                                        onLock={handleLock}
                                        onSelect={handleSelect}
                                        onTooltipEnter={handleTooltipEnter}
                                        onTooltipLeave={handleTooltipLeave}
                                    />
                                ))}
                            </tbody>
                        </table>
                    )}
            </div>
            {tooltipVisible && tooltipContent && (
                <div
                    ref={tooltipRef}
                    className="custom-tooltip visible"
                >
                    <div className="tooltip-text" ref={tooltipTextRef}>
                        {tooltipContent.head && <strong>{tooltipContent.head}</strong>}
                        {tooltipContent.bodyLines.map((line, i) => <div key={i}>{line}</div>)}
                    </div>
                    {tooltipContent.entries.length > 0 && (
                        <div className="tooltip-entries" ref={tooltipEntriesRef}>
                            <table>
                                <tbody>
                                    {tooltipContent.entries.map(({ label, value }, i) => (
                                        <tr key={i}>
                                            <th scope="row">{label}</th>
                                            <td>{value}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                    <div ref={tooltipEllipsisRef} hidden>...</div>
                </div>
            )}
        </div>
    );
}
