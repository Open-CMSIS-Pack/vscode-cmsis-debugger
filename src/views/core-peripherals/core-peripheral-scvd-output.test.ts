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

async function renderPeripheral(fileName: string, registerBase: number, registers: Buffer) {
    const adapter = debugSessionFactory(gdbTargetConfiguration());
    adapter.customRequest.mockImplementation(async (command, args: DebugProtocol.ReadMemoryArguments) => {
        if (command !== 'readMemory') {
            throw new Error(`Unexpected debug request: ${command}`);
        }
        const offset = Number(args.memoryReference) - registerBase + (args.offset ?? 0);
        return { data: registers.subarray(offset, offset + args.count).toString('base64') };
    });
    const session = new GDBTargetDebugSession(adapter);
    session.targetState = 'stopped';
    const viewer = new ComponentViewerInstance();
    const scvd = URI.file(path.resolve(__dirname, '../../../configs/core-peripherals', fileName));
    await viewer.readModel(scvd, session, new GDBTargetDebugTracker());
    await viewer.update();
    return viewer.getGuiTree();
}

async function renderFaultReports(bfsr: number, sfsr: number, afsr: number) {
    const registers = Buffer.alloc(0x100);
    registers.writeUInt8(bfsr, 0x29);
    registers.writeUInt32LE(afsr, 0x3C);
    registers.writeUInt32LE(0x10, 0x44); // ID_PFR1 indicates the Security Extension.
    registers.writeUInt32LE(sfsr, 0xE4);

    const tree = await renderPeripheral('Fault_Reports.scvd', 0xE000ED00, registers);
    return tree?.find(node => node.getGuiName() === 'Fault Reports')?.children;
}

describe('Fault Reports', () => {
    it.each([
        { bfsr: 0x20, sfsr: 0, busBit: '1', secureBit: '0' },
        { bfsr: 0, sfsr: 0x20, busBit: '0', secureBit: '1' },
    ])('shows independent LSPERR values for BFSR=$bfsr and SFSR=$sfsr', async ({ bfsr, sfsr, busBit, secureBit }) => {
        const groups = await renderFaultReports(bfsr, sfsr, 0);
        const bus = groups?.find(node => node.getGuiName() === 'Bus Faults');
        const secure = groups?.find(node => node.getGuiName() === 'Secure Faults');
        expect(bus?.getGuiValue()?.trim()).toBe(bfsr ? 'LSPERR' : '');
        expect(secure?.getGuiValue()?.trim()).toBe(sfsr ? 'LSPERR' : '');
        const busStatus = bus?.children.find(node => node.getGuiName() === 'Status (BFSR)');
        const secureStatus = secure?.children.find(node => node.getGuiName() === 'Status (SFSR)');
        expect(busStatus?.children.find(node => node.getGuiName() === 'LSPERR')?.getGuiValue()).toBe(busBit);
        expect(secureStatus?.children.find(node => node.getGuiName() === 'LSPERR')?.getGuiValue()).toBe(secureBit);
    });

    it.each([
        { afsr: 0, summary: '' },
        { afsr: 0xABCD1234, summary: '0xABCD1234' },
    ])('summarizes AFSR=$afsr and keeps the status row visible', async ({ afsr, summary }) => {
        const groups = await renderFaultReports(0, 0, afsr);
        const auxiliary = groups?.find(node => node.getGuiName() === 'Auxiliary Faults');
        expect(auxiliary?.getGuiValue()).toBe(summary);
        expect(auxiliary?.children.find(node => node.getGuiName() === 'Status (AFSR)')?.getGuiValue())
            .toBe(afsr ? summary : '0x00000000');
    });
});

describe('NVIC vector handlers', () => {
    it('shows status and priority in both IRQ summaries and the Priority child', async () => {
        const registers = Buffer.alloc(0x1000);
        registers.writeUInt32LE(2, 0x010); // SysTick CTRL.TICKINT
        registers.writeUInt8(240, 0xD23); // SysTick priority in SHPR3
        registers.writeUInt32LE(2, 0x100); // ISER0: IRQ 1 enabled
        registers.writeUInt32LE(1, 0x200); // ISPR0: IRQ 0 pending
        registers.writeUInt32LE(2, 0x300); // IABR0: IRQ 1 active
        registers.writeUInt8(255, 0x401); // IPR byte for IRQ 1

        const tree = await renderPeripheral('Nested_Vectored_Interrupt_Controller.scvd', 0xE000E000, registers);
        const nvic = tree?.find(node => node.getGuiName() === 'Nested Vectored Interrupt Controller');
        const handlers = nvic?.children.find(node => node.getGuiName() === 'Vector Handlers')?.children;
        const cases = [
            { name: 'Non-maskable Interrupt (NMI)', status: 'En 1, Pend 0, Act 0', priority: -2 },
            { name: 'Hard Fault (HARDFAULT)', status: 'En 1, Pend 0, Act 0', priority: -1 },
            { name: 'System Tick Timer (SYSTICK)', status: 'En 1, Pend 0, Act 0', priority: 240 },
            { name: 'IRQ_0', status: 'En 0, Pend 1, Act 0', priority: 0 },
            { name: 'IRQ_1', status: 'En 1, Pend 0, Act 1', priority: 255 },
        ];
        for (const { name, status, priority } of cases) {
            const row = handlers?.find(node => node.getGuiName() === name);
            expect(row?.getGuiValue()).toBe(`${status}, Prio ${priority}`);
            expect(row?.children.find(node => node.getGuiName() === 'Priority')?.getGuiValue()).toBe(String(priority));
        }
    });
});
