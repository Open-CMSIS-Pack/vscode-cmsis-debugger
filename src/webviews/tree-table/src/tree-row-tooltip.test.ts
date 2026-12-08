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
const children = ['Enabled: 0', 'Flags: zero, carry'];

describe('buildRowTooltip', () => {
    it('places info below explicit value text and separates the child section', () => {
        expect(buildRowTooltip({ ...row, tooltipBody: ['Value: 0x00'], tooltipInfo: info, tooltipChildren: children }))
            .toEqual({ head: 'IRQ', bodyLines: ['Value: 0x00', info, ...children], childSectionStart: 2 });
    });

    it('separates children from the heading when value and info are absent', () => {
        expect(buildRowTooltip({ ...row, value: 'En 0, Pend 0, Act 0, Prio 0', tooltipChildren: children }))
            .toEqual({ head: 'IRQ', bodyLines: children, childSectionStart: 0 });
    });

    it('places info directly above the separator when there is no explicit value', () => {
        expect(buildRowTooltip({ ...row, tooltipInfo: info, tooltipChildren: children }))
            .toEqual({ head: 'IRQ', bodyLines: [info, ...children], childSectionStart: 1 });
    });

    it('preserves leaf value formatting and appends info without a separator', () => {
        expect(buildRowTooltip({ ...row, value: '0, , 1,', tooltipInfo: info }))
            .toEqual({ head: 'IRQ', bodyLines: ['0', '1', info] });
        expect(buildRowTooltip({ ...row, tooltipInfo: info }))
            .toEqual({ head: 'IRQ', bodyLines: [info] });
    });

    it('omits empty sections and avoids a leading separator without a heading', () => {
        expect(buildRowTooltip(row)).toEqual({ head: 'IRQ', bodyLines: [] });
        expect(buildRowTooltip({ ...row, name: '', tooltipChildren: children }))
            .toEqual({ head: '', bodyLines: children });
        expect(buildRowTooltip({ ...row, name: '', value: '  ' })).toBeUndefined();
    });

    it('shows all children when the heading and 14 child lines fit', () => {
        const childLines = Array.from({ length: 14 }, (_, i) => `IRQ ${i}`);
        expect(buildRowTooltip({ ...row, tooltipChildren: childLines }))
            .toEqual({ head: 'IRQ', bodyLines: childLines, childSectionStart: 0 });
    });

    it('reserves space for the heading, value and info before truncating children', () => {
        const childLines = Array.from({ length: 30 }, (_, i) => `IRQ ${i}`);
        expect(buildRowTooltip({ ...row, tooltipBody: ['Value: 0x00'], tooltipInfo: info, tooltipChildren: childLines }))
            .toEqual({ head: 'IRQ', bodyLines: ['Value: 0x00', info, ...childLines.slice(0, 12), '...'], childSectionStart: 2 });
    });

    it('uses the entire text budget without a heading and skips a separator before omitted children', () => {
        const valueLines = Array.from({ length: 15 }, (_, i) => `Value ${i}`);
        expect(buildRowTooltip({ ...row, name: '', tooltipBody: valueLines, tooltipChildren: children }))
            .toEqual({ head: '', bodyLines: [...valueLines, '...'] });
    });

    it('also truncates long leaf values', () => {
        const valueLines = Array.from({ length: 20 }, (_, i) => `Value ${i}`);
        expect(buildRowTooltip({ ...row, value: valueLines.join(', ') }))
            .toEqual({ head: 'IRQ', bodyLines: [...valueLines.slice(0, 14), '...'] });
    });
});
