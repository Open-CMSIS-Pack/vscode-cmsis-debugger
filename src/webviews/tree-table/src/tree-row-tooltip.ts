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

import type { FlatRow, TooltipContent } from './types';

export const MAX_TOOLTIP_TEXT_LINES = 15;

export function buildRowTooltip(row: FlatRow): TooltipContent | undefined {
    const head = (row.tooltipHead ?? row.name).trim();
    const children = row.tooltipChildren ?? [];
    const value = row.tooltipBody ?? (children.length ? '' : row.value);
    const valueLines = typeof value === 'string' ? value.split(/,\s*/) : value;
    const bodyLines = valueLines.filter(line => line.trim());

    if (row.tooltipInfo) {
        bodyLines.push(row.tooltipInfo);
    }
    const firstChildLine = bodyLines.length;
    const maxBodyLines = MAX_TOOLTIP_TEXT_LINES - Number(Boolean(head));
    const truncated = firstChildLine + children.length > maxBodyLines;
    bodyLines.length = Math.min(firstChildLine, maxBodyLines);
    bodyLines.push(...children.slice(0, maxBodyLines - bodyLines.length));
    const tooltip: TooltipContent = { head, bodyLines };
    if (firstChildLine < bodyLines.length && (head || firstChildLine > 0)) {
        tooltip.childSectionStart = firstChildLine;
    }
    if (truncated) {
        bodyLines.push('...');
    }

    return head || bodyLines.length ? tooltip : undefined;
}
