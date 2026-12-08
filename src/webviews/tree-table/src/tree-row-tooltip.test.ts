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

import { buildRowTooltip } from './tree-row-tooltip';
import type { FlatRow } from './types';

const row: FlatRow = { id: 'irq', depth: 0, expanded: false, hasChildren: false, name: 'IRQ', value: '' };
const info = 'Interrupt state, sampled on halt.';
const children = [{ label: 'Enabled', value: '0' }, { label: 'Flags', value: 'zero, carry' }];
const irqEntries = (count: number) => Array.from({ length: count }, (_, i) => ({ label: `IRQ ${i}`, value: String(i) }));

describe('buildRowTooltip', () => {
    it('keeps explicit value text and info above the child entries', () => {
        expect(buildRowTooltip({ ...row, tooltipBody: ['Value: 0x00'], tooltipInfo: info, tooltipChildren: children }))
            .toEqual({ head: 'IRQ', bodyLines: ['Value: 0x00', info], entries: children, truncated: false });
    });

    it('separates children from the heading when value and info are absent', () => {
        expect(buildRowTooltip({ ...row, value: 'En 0, Pend 0, Act 0, Prio 0', tooltipChildren: children }))
            .toEqual({ head: 'IRQ', bodyLines: [], entries: children, truncated: false });
    });

    it('places info above the entries when there is no explicit value', () => {
        expect(buildRowTooltip({ ...row, tooltipInfo: info, tooltipChildren: children }))
            .toEqual({ head: 'IRQ', bodyLines: [info], entries: children, truncated: false });
    });

    it('preserves leaf value formatting and appends info without a separator', () => {
        expect(buildRowTooltip({ ...row, value: '0, , 1,', tooltipInfo: info }))
            .toEqual({ head: 'IRQ', bodyLines: ['0', '1', info], entries: [], truncated: false });
        expect(buildRowTooltip({ ...row, tooltipInfo: info }))
            .toEqual({ head: 'IRQ', bodyLines: [info], entries: [], truncated: false });
    });

    it('omits empty sections and can show entries without a heading', () => {
        expect(buildRowTooltip(row)).toEqual({ head: 'IRQ', bodyLines: [], entries: [], truncated: false });
        expect(buildRowTooltip({ ...row, name: '', tooltipChildren: children }))
            .toEqual({ head: '', bodyLines: [], entries: children, truncated: false });
        expect(buildRowTooltip({ ...row, name: '', value: '  ' })).toBeUndefined();
    });

    it('shows all children when the heading and 14 child lines fit', () => {
        const entries = irqEntries(14);
        expect(buildRowTooltip({ ...row, tooltipChildren: entries }))
            .toEqual({ head: 'IRQ', bodyLines: [], entries, truncated: false });
    });

    it('reserves space for the heading, value and info before truncating children', () => {
        const entries = irqEntries(30);
        expect(buildRowTooltip({ ...row, tooltipBody: ['Value: 0x00'], tooltipInfo: info, tooltipChildren: entries }))
            .toEqual({ head: 'IRQ', bodyLines: ['Value: 0x00', info], entries: entries.slice(0, 12), truncated: true });
    });

    it('uses the entire text budget without a heading and marks omitted children', () => {
        const valueLines = Array.from({ length: 15 }, (_, i) => `Value ${i}`);
        expect(buildRowTooltip({ ...row, name: '', tooltipBody: valueLines, tooltipChildren: children }))
            .toEqual({ head: '', bodyLines: valueLines, entries: [], truncated: true });
    });

    it('also truncates long leaf values', () => {
        const valueLines = Array.from({ length: 20 }, (_, i) => `Value ${i}`);
        expect(buildRowTooltip({ ...row, value: valueLines.join(', ') }))
            .toEqual({ head: 'IRQ', bodyLines: valueLines.slice(0, 14), entries: [], truncated: true });
    });
});
