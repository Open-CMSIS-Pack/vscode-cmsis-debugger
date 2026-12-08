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
            .toEqual({ head: 'IRQ', bodyLines: ['Value: 0x00', info, '', ...children] });
    });

    it('separates children from the heading when value and info are absent', () => {
        expect(buildRowTooltip({ ...row, value: 'en 0, pend 0, act 0, prio 0', tooltipChildren: children }))
            .toEqual({ head: 'IRQ', bodyLines: ['', ...children] });
    });

    it('places info directly above the separator when there is no explicit value', () => {
        expect(buildRowTooltip({ ...row, tooltipInfo: info, tooltipChildren: children }))
            .toEqual({ head: 'IRQ', bodyLines: [info, '', ...children] });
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
});
