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

import * as path from 'node:path';
import type { DebugProtocol } from '@vscode/debugprotocol';
import { URI } from 'vscode-uri';
import { debugSessionFactory } from '../../__test__/vscode.factory';
import { gdbTargetConfiguration } from '../../debug-configuration/debug-configuration.factory';
import { GDBTargetDebugSession, GDBTargetDebugTracker } from '../../debug-session';
import { ComponentViewerInstance } from '../component-viewer/component-viewer-instance';

const FAULT_REPORTS = URI.file(path.resolve(__dirname, '../../../configs/core-peripherals/Fault_Reports.scvd'));
const SCB_BASE = 0xE000ED00;

async function renderFaultReports(bfsr: number, sfsr: number, afsr: number) {
    const registers = Buffer.alloc(0x100);
    registers.writeUInt8(bfsr, 0x29);
    registers.writeUInt32LE(afsr, 0x3C);
    registers.writeUInt32LE(0x10, 0x44); // ID_PFR1 indicates the Security Extension.
    registers.writeUInt32LE(sfsr, 0xE4);

    const adapter = debugSessionFactory(gdbTargetConfiguration());
    adapter.customRequest.mockImplementation(async (command, args: DebugProtocol.ReadMemoryArguments) => {
        if (command !== 'readMemory') {
            throw new Error(`Unexpected debug request: ${command}`);
        }
        const offset = Number(args.memoryReference) - SCB_BASE + (args.offset ?? 0);
        return { data: registers.subarray(offset, offset + args.count).toString('base64') };
    });
    const session = new GDBTargetDebugSession(adapter);
    session.targetState = 'stopped';
    const viewer = new ComponentViewerInstance();
    await viewer.readModel(FAULT_REPORTS, session, new GDBTargetDebugTracker());
    await viewer.update();
    return viewer.getGuiTree()?.find(node => node.name === 'Fault Reports')?.children;
}

describe('Fault Reports', () => {
    it.each([
        { bfsr: 0x20, sfsr: 0, busBit: '1', secureBit: '0' },
        { bfsr: 0, sfsr: 0x20, busBit: '0', secureBit: '1' },
    ])('shows independent LSPERR values for BFSR=$bfsr and SFSR=$sfsr', async ({ bfsr, sfsr, busBit, secureBit }) => {
        const groups = await renderFaultReports(bfsr, sfsr, 0);
        const bus = groups?.find(node => node.name === 'Bus Faults');
        const secure = groups?.find(node => node.name === 'Secure Faults');
        expect(bus?.value?.trim()).toBe(bfsr ? 'LSPERR' : '');
        expect(secure?.value?.trim()).toBe(sfsr ? 'LSPERR' : '');
        const busStatus = bus?.children.find(node => node.name === 'Status (BFSR)');
        const secureStatus = secure?.children.find(node => node.name === 'Status (SFSR)');
        expect(busStatus?.children.find(node => node.name === 'LSPERR')?.value).toBe(busBit);
        expect(secureStatus?.children.find(node => node.name === 'LSPERR')?.value).toBe(secureBit);
    });

    it.each([
        { afsr: 0, summary: '' },
        { afsr: 0xABCD1234, summary: '0xABCD1234' },
    ])('summarizes AFSR=$afsr and keeps the status row visible', async ({ afsr, summary }) => {
        const groups = await renderFaultReports(0, 0, afsr);
        const auxiliary = groups?.find(node => node.name === 'Auxiliary Faults');
        expect(auxiliary?.value).toBe(summary);
        expect(auxiliary?.children.find(node => node.name === 'Status (AFSR)')?.value)
            .toBe(afsr ? summary : '0x00000000');
    });
});
