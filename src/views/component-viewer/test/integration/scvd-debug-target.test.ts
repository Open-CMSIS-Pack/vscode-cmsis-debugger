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

/**
 * Integration test for ScvdDebugTarget.
 */

import { componentViewerLogger } from '../../../../logger';
import { ScvdDebugTarget, gdbNameFor, toGdbSymbol, __test__ } from '../../scvd-debug-target';
import { TargetReadCache } from '../../target-read-cache';
import type { GDBTargetDebugSession, GDBTargetDebugTracker } from '../../../../debug-session';

type AccessMock = {
    setActiveSession: jest.Mock;
    evaluateSymbolAddress: jest.Mock;
    evaluateSymbolName: jest.Mock;
    evaluateSymbolContext: jest.Mock;
    evaluateNumberOfArrayElements: jest.Mock;
    evaluateSymbolSize: jest.Mock;
    evaluateMemory: jest.Mock;
    evaluateRegisterValue: jest.Mock;
};

type TrackerWithCallbacks = {
    onContinued: (cb: (event: { session: GDBTargetDebugSession }) => void) => void;
    onStopped: (cb: (event: { session: GDBTargetDebugSession }) => void) => void;
    _continued?: (event: { session: GDBTargetDebugSession }) => void;
    _stopped?: (event: { session: GDBTargetDebugSession }) => void;
};

const createTrackerWithCallbacks = (): TrackerWithCallbacks => {
    const tracker: TrackerWithCallbacks = {
        onContinued: (cb) => { tracker._continued = cb; },
        onStopped: (cb) => { tracker._stopped = cb; },
    };
    return tracker;
};

let accessMock: AccessMock;
jest.mock('../../component-viewer-target-access', () => ({
    ComponentViewerTargetAccess: jest.fn(() => accessMock),
}));
jest.mock('../../stats-config', () => {
    const { PerfStats } = jest.requireActual('../../perf-stats');
    const { TargetReadStats, TargetReadTiming } = jest.requireActual('../../target-read-stats');
    const perf = new PerfStats();
    perf.setBackendEnabled(true);
    return {
        perf,
        targetReadStats: new TargetReadStats(),
        targetReadTimingStats: new TargetReadTiming(),
    };
});

const session = { session: { id: 'sess-1' } } as unknown as GDBTargetDebugSession;

describe('scvd-debug-target', () => {
    beforeEach(() => {
        accessMock = {
            setActiveSession: jest.fn(),
            evaluateSymbolAddress: jest.fn(),
            evaluateSymbolName: jest.fn(),
            evaluateSymbolContext: jest.fn(),
            evaluateNumberOfArrayElements: jest.fn(),
            evaluateSymbolSize: jest.fn(),
            evaluateMemory: jest.fn(),
            evaluateRegisterValue: jest.fn(),
        };
        jest.clearAllMocks();
    });

    it('normalizes register names and maps to gdb names', () => {
        expect(gdbNameFor(' r0 ')).toBe('r0');
        expect(gdbNameFor('MSP_s')).toBe('msp_s');
        expect(gdbNameFor('unknown')).toBeUndefined();
    });

    it('converts symbol path notation to GDB qualified syntax', () => {
        expect(toGdbSymbol('tasks.c/xSchedulerRunning')).toBe('\'tasks.c\'::xSchedulerRunning');
        expect(toGdbSymbol('main.c/myGlobal')).toBe('\'main.c\'::myGlobal');
        expect(toGdbSymbol('xSchedulerRunning')).toBe('xSchedulerRunning');
        expect(toGdbSymbol('/noFile')).toBe('/noFile');
        expect(toGdbSymbol('noSymbol/')).toBe('noSymbol/');
        expect(toGdbSymbol('')).toBe('');
    });

    it('resolves symbol info when session is active', async () => {
        accessMock.evaluateSymbolAddress.mockResolvedValue('0x100');
        const tracker = { onContinued: jest.fn(), onStopped: jest.fn() } as unknown as GDBTargetDebugTracker;
        const target = new ScvdDebugTarget();
        target.init(session, tracker);

        await expect(target.getSymbolInfo('foo')).resolves.toEqual({ name: 'foo', address: 0x100 });

        accessMock.evaluateSymbolAddress.mockResolvedValue('zzz');
        const spy = jest.spyOn(componentViewerLogger, 'error').mockImplementation(() => {});
        target.init(session, tracker);
        await expect(target.getSymbolInfo('foo')).resolves.toBeUndefined();
        spy.mockRestore();
    });

    it('returns undefined for missing session or symbol', async () => {
        const target = new ScvdDebugTarget();
        await expect(target.getSymbolInfo(undefined as unknown as string)).resolves.toBeUndefined();
        await expect(target.getSymbolInfo('foo')).resolves.toBeUndefined();
        await expect(target.findSymbolNameAtAddress(0x200)).resolves.toBeUndefined();
        await expect(target.findSymbolContextAtAddress(0x200n)).resolves.toBeUndefined();
        await expect(target.getNumArrayElements('arr')).resolves.toBeUndefined();
        await expect(target.getNumArrayElements(undefined as unknown as string)).resolves.toBeUndefined();
        await expect(target.getTargetIsRunning()).resolves.toBe(false);
        await expect(target.getSymbolSize('sym')).resolves.toBeUndefined();
        await expect(target.readMemory(0, 4)).resolves.toBeUndefined();
    });

    it('finds symbol name and context, handling errors', async () => {
        accessMock.evaluateSymbolName.mockResolvedValue('main');
        accessMock.evaluateSymbolContext.mockResolvedValue('file.c:10');
        const tracker = { onContinued: jest.fn(), onStopped: jest.fn() } as unknown as GDBTargetDebugTracker;
        const target = new ScvdDebugTarget();
        target.init(session, tracker);

        await expect(target.findSymbolNameAtAddress(0x200)).resolves.toBe('main');
        await expect(target.findSymbolContextAtAddress(0x200)).resolves.toBe('file.c:10');

        const spy = jest.spyOn(componentViewerLogger, 'error').mockImplementation(() => {});
        accessMock.evaluateSymbolName.mockRejectedValue(new Error('fail'));
        await expect(target.findSymbolNameAtAddress(0x200)).resolves.toBeUndefined();
        accessMock.evaluateSymbolContext.mockRejectedValue(new Error('fail'));
        await expect(target.findSymbolContextAtAddress(0x200)).resolves.toBeUndefined();
        spy.mockRestore();
    });

    it('handles array length and running state tracking', async () => {
        const tracker = createTrackerWithCallbacks();

        const target = new ScvdDebugTarget();
        target.init(session, tracker as unknown as GDBTargetDebugTracker);

        expect(await target.getNumArrayElements('sym')).toBeUndefined();
        accessMock.evaluateNumberOfArrayElements.mockResolvedValue(7);
        await expect(target.getNumArrayElements('sym')).resolves.toBe(7);

        expect(await target.getTargetIsRunning()).toBe(false);
        await tracker._continued?.({ session });
        expect(await target.getTargetIsRunning()).toBe(true);
        await tracker._stopped?.({ session });
        expect(await target.getTargetIsRunning()).toBe(false);

        // Mismatched session id should be ignored
        await tracker._continued?.({ session: { session: { id: 'other' } } as unknown as GDBTargetDebugSession });
        expect(await target.getTargetIsRunning()).toBe(false);
        await tracker._stopped?.({ session: { session: { id: 'other' } } as unknown as GDBTargetDebugSession });
        expect(await target.getTargetIsRunning()).toBe(false);
    });

    it('uses cached symbol metadata while running and skips new symbol evaluations', async () => {
        const tracker = createTrackerWithCallbacks();
        const target = new ScvdDebugTarget();
        target.init(session, tracker as unknown as GDBTargetDebugTracker);

        accessMock.evaluateSymbolAddress.mockResolvedValue('0x200');
        accessMock.evaluateNumberOfArrayElements.mockResolvedValue(8);
        accessMock.evaluateSymbolSize.mockResolvedValue(32);
        accessMock.evaluateSymbolName.mockResolvedValue('main');
        accessMock.evaluateSymbolContext.mockResolvedValue('main.c:10');

        await expect(target.findSymbolAddress('foo')).resolves.toBe(0x200);
        await expect(target.getNumArrayElements('foo')).resolves.toBe(8);
        await expect(target.getSymbolSize('foo')).resolves.toBe(32);
        await expect(target.findSymbolNameAtAddress(0x200)).resolves.toBe('main');
        await expect(target.findSymbolContextAtAddress(0x200)).resolves.toBe('main.c:10');

        accessMock.evaluateSymbolAddress.mockClear();
        accessMock.evaluateNumberOfArrayElements.mockClear();
        accessMock.evaluateSymbolSize.mockClear();
        accessMock.evaluateSymbolName.mockClear();
        accessMock.evaluateSymbolContext.mockClear();
        await tracker._continued?.({ session });

        await expect(target.findSymbolAddress('foo')).resolves.toBe(0x200);
        await expect(target.getNumArrayElements('foo')).resolves.toBe(8);
        await expect(target.getSymbolSize('foo')).resolves.toBe(32);
        await expect(target.findSymbolNameAtAddress(0x200)).resolves.toBe('main');
        await expect(target.findSymbolContextAtAddress(0x200)).resolves.toBe('main.c:10');

        await expect(target.findSymbolAddress('bar')).resolves.toBeUndefined();
        await expect(target.getNumArrayElements('bar')).resolves.toBeUndefined();
        await expect(target.getSymbolSize('bar')).resolves.toBeUndefined();
        await expect(target.findSymbolNameAtAddress(0x201)).resolves.toBeUndefined();
        await expect(target.findSymbolContextAtAddress(0x201)).resolves.toBeUndefined();

        expect(accessMock.evaluateSymbolAddress).not.toHaveBeenCalled();
        expect(accessMock.evaluateNumberOfArrayElements).not.toHaveBeenCalled();
        expect(accessMock.evaluateSymbolSize).not.toHaveBeenCalled();
        expect(accessMock.evaluateSymbolName).not.toHaveBeenCalled();
        expect(accessMock.evaluateSymbolContext).not.toHaveBeenCalled();

        await tracker._stopped?.({ session });
    });

    it('treats unknown target state as unsafe and skips symbol evaluation on cache miss', async () => {
        const unknownSession = {
            session: { id: 'sess-unknown' },
            targetState: 'unknown'
        } as unknown as GDBTargetDebugSession;
        const tracker = { onContinued: jest.fn(), onStopped: jest.fn() } as unknown as GDBTargetDebugTracker;
        const target = new ScvdDebugTarget();
        target.init(unknownSession, tracker);

        await expect(target.getTargetIsRunning()).resolves.toBe(true);

        accessMock.evaluateSymbolAddress.mockResolvedValue('0x200');
        accessMock.evaluateSymbolName.mockResolvedValue('main');
        accessMock.evaluateSymbolContext.mockResolvedValue('main.c:10');

        await expect(target.findSymbolAddress('foo')).resolves.toBeUndefined();
        await expect(target.findSymbolNameAtAddress(0x200)).resolves.toBeUndefined();
        await expect(target.findSymbolContextAtAddress(0x200)).resolves.toBeUndefined();

        expect(accessMock.evaluateSymbolAddress).not.toHaveBeenCalled();
        expect(accessMock.evaluateSymbolName).not.toHaveBeenCalled();
        expect(accessMock.evaluateSymbolContext).not.toHaveBeenCalled();
    });

    it('finds symbol address and size', async () => {
        accessMock.evaluateSymbolAddress.mockResolvedValue('0x200');
        accessMock.evaluateSymbolSize.mockResolvedValue(16);
        const tracker = { onContinued: jest.fn(), onStopped: jest.fn() } as unknown as GDBTargetDebugTracker;
        const target = new ScvdDebugTarget();
        target.init(session, tracker);

        await expect(target.findSymbolAddress('foo')).resolves.toBe(0x200);
        await expect(target.getSymbolSize('foo')).resolves.toBe(16);

        accessMock.evaluateSymbolSize.mockResolvedValue(-1);
        target.init(session, tracker);
        await expect(target.getSymbolSize('foo')).resolves.toBeUndefined();
        await expect(target.getSymbolSize('')).resolves.toBeUndefined();

        accessMock.evaluateSymbolAddress.mockResolvedValue(undefined);
        await expect(target.findSymbolAddress('foo')).resolves.toBeUndefined();
    });

    it('decodes base64 and reads memory', async () => {
        const tracker = { onContinued: jest.fn(), onStopped: jest.fn() } as unknown as GDBTargetDebugTracker;
        const target = new ScvdDebugTarget();
        target.init(session, tracker);

        expect(target.decodeGdbData('AQID')).toEqual(new Uint8Array([1, 2, 3]));
        expect(target.decodeGdbData('AQIDBA')).toEqual(new Uint8Array([1, 2, 3, 4]));
        // atob path
        const globalWithBuffer = global as unknown as { Buffer: typeof Buffer | undefined; atob: ((value: string) => string) | undefined };
        const origBuffer = globalWithBuffer.Buffer;
        const origAtob = globalWithBuffer.atob;
        globalWithBuffer.Buffer = undefined;
        globalWithBuffer.atob = (str: string) => origBuffer?.from(str, 'base64').toString('binary') ?? '';
        expect(target.decodeGdbData('AQID')).toEqual(new Uint8Array([1, 2, 3]));
        globalWithBuffer.Buffer = origBuffer;
        globalWithBuffer.atob = origAtob;

        accessMock.evaluateMemory.mockResolvedValue('AQID');
        await expect(target.readMemory(0x0, 3)).resolves.toEqual(new Uint8Array([1, 2, 3]));

        await target.beginUpdateCycle();
        accessMock.evaluateMemory.mockResolvedValue('Unable to read');
        await expect(target.readMemory(0x10, 3)).resolves.toBeUndefined();

        accessMock.evaluateMemory.mockResolvedValue(undefined);
        await expect(target.readMemory(0x10, 3)).resolves.toBeUndefined();

        const errorSpy = jest.spyOn(componentViewerLogger, 'error').mockImplementation(() => {});
        accessMock.evaluateMemory.mockResolvedValue('No active session');
        await expect(target.readMemory(0x10, 3)).resolves.toBeUndefined();
        expect(errorSpy).toHaveBeenCalled();
        errorSpy.mockRestore();

        const invalidSpy = jest.spyOn(componentViewerLogger, 'error').mockImplementation(() => {});
        accessMock.evaluateMemory.mockResolvedValue('bad@');
        await expect(target.readMemory(0x10, 3)).resolves.toBeUndefined();
        expect(invalidSpy).toHaveBeenCalled();
        invalidSpy.mockRestore();

        accessMock.evaluateMemory.mockResolvedValue('AQID');
        const decodeSpy = jest.spyOn(target, 'decodeGdbData').mockReturnValue(undefined);
        await expect(target.readMemory(0x10, 3)).resolves.toBeUndefined();
        decodeSpy.mockRestore();

        accessMock.evaluateMemory.mockResolvedValue('AQID'); // len 3 vs requested 4
        await expect(target.readMemory(0x10, 4)).resolves.toBeUndefined();
    });

    describe('calculateMemoryUsage', () => {
        const address = 0x1000;
        const fill = 0xCCCCCCCC;
        const magic = 0xE25A2EA5;
        const magicBytes = [0xA5, 0x2E, 0x5A, 0xE2];

        it.each([
            {
                name: 'reserves the magic word when all following fill is intact',
                bytes: [...magicBytes, 0xCC, 0xCC, 0xCC, 0xCC],
                fillPattern: fill, magicValue: magic, freeBytes: 4, overflow: false,
            },
            {
                name: 'reports zero free bytes for an intact magic word with no remaining fill',
                bytes: [...magicBytes, 0x11, 0x11, 0x11, 0x11],
                fillPattern: fill, magicValue: magic, freeBytes: 0, overflow: false,
            },
            {
                name: 'reports zero free bytes when the range contains only the magic word',
                bytes: magicBytes,
                fillPattern: fill, magicValue: magic, freeBytes: 0, overflow: false,
            },
            {
                name: 'reports overflow for a missing magic word even when fill is intact',
                bytes: [0xCC, 0xCC, 0xCC, 0xCC, 0xCC],
                fillPattern: fill, magicValue: magic, freeBytes: 0, overflow: true,
            },
            {
                name: 'reports overflow when both magic and fill are absent',
                bytes: [0x11, 0x11, 0x11, 0x11, 0x11],
                fillPattern: fill, magicValue: magic, freeBytes: 0, overflow: true,
            },
            {
                name: 'counts the matching bytes at the base without a separate magic word',
                bytes: [0xCC, 0xCC, 0x11, 0xCC],
                fillPattern: fill, magicValue: fill, freeBytes: 2, overflow: false,
            },
            {
                name: 'reports zero free bytes without overflow when neither fill nor a guard is present',
                bytes: [0x11, 0x11, 0x11, 0x11],
                fillPattern: fill, magicValue: fill, freeBytes: 0, overflow: false,
            },
            {
                name: 'counts an all-zero range shorter than a word as completely free',
                bytes: [0, 0, 0],
                fillPattern: 0, magicValue: 0, freeBytes: 3, overflow: false,
            },
            {
                name: 'detects a nonzero byte in a zero-filled range with no guard',
                bytes: [0, 0, 1, 0],
                fillPattern: 0, magicValue: 0, freeBytes: 2, overflow: false,
            },
            {
                name: 'accepts zero as a magic value distinct from the fill pattern',
                bytes: [0, 0, 0, 0, 0xCC],
                fillPattern: fill, magicValue: 0, freeBytes: 1, overflow: false,
            },
            {
                name: 'accepts zero as a fill pattern following a separate magic word',
                bytes: [...magicBytes, 0, 0, 0, 1],
                fillPattern: 0, magicValue: magic, freeBytes: 3, overflow: false,
            },
            {
                name: 'checks the trailing bytes of a little-endian fill pattern',
                bytes: [0xD4, 0xC3, 0xB2, 0xA1, 0xD4, 0xC3, 0xA1],
                fillPattern: 0xA1B2C3D4, magicValue: 0xA1B2C3D4, freeBytes: 6, overflow: false,
            },
        ])('$name', async ({ bytes, fillPattern, magicValue, freeBytes, overflow }) => {
            const target = new ScvdDebugTarget();
            const data = Uint8Array.of(0xFF, ...bytes, 0xFF).subarray(1);
            const size = bytes.length;
            const readMemory = jest.spyOn(target, 'readMemory').mockResolvedValue(data);
            const usedBytes = size - freeBytes;
            const usedPercent = Math.trunc(usedBytes * 100 / size);
            const expected = (usedBytes | (usedPercent << 20) | (overflow ? 0x80000000 : 0)) >>> 0;

            await expect(target.calculateMemoryUsage(address, size, fillPattern, magicValue)).resolves.toBe(expected);
            expect(readMemory.mock.calls).toEqual([[address, size]]);
        });

        it('returns no result for a failed or incomplete read', async () => {
            const target = new ScvdDebugTarget();
            jest.spyOn(target, 'readMemory')
                .mockResolvedValueOnce(undefined)
                .mockResolvedValueOnce(Uint8Array.from(magicBytes));

            await expect(target.calculateMemoryUsage(address, 8, fill, magic)).resolves.toBeUndefined();
            await expect(target.calculateMemoryUsage(address, 8, fill, magic)).resolves.toBeUndefined();
        });

        it('returns no result when the scan range cannot contain the expected magic word', async () => {
            const target = new ScvdDebugTarget();
            const readMemory = jest.spyOn(target, 'readMemory');

            await expect(target.calculateMemoryUsage(address, 3, fill, magic)).resolves.toBeUndefined();
            expect(readMemory).not.toHaveBeenCalled();
        });

        it('returns zero usage for a zero address or size without reading memory', async () => {
            const target = new ScvdDebugTarget();
            const readMemory = jest.spyOn(target, 'readMemory');

            await expect(target.calculateMemoryUsage(0, 8, fill, magic)).resolves.toBe(0);
            await expect(target.calculateMemoryUsage(address, 0, fill, magic)).resolves.toBe(0);
            expect(readMemory).not.toHaveBeenCalled();
        });
    });

    it('reads string from pointer and registers', async () => {
        const target = new ScvdDebugTarget();
        await expect(target.readUint8ArrayStrFromPointer(0, 1, 4)).resolves.toBeUndefined();

        const tracker = { onContinued: jest.fn(), onStopped: jest.fn() } as unknown as GDBTargetDebugTracker;
        target.init(session, tracker);
        target.readMemory = jest.fn().mockResolvedValue(new Uint8Array([1, 2, 3, 4]));
        await expect(target.readUint8ArrayStrFromPointer(1, 1, 4)).resolves.toEqual(new Uint8Array([1, 2, 3, 4]));

        const spy = jest.spyOn(componentViewerLogger, 'error').mockImplementation(() => {});
        await expect(target.readRegister('unknown')).resolves.toBeUndefined();
        spy.mockRestore();

        accessMock.evaluateRegisterValue.mockResolvedValue(5);
        await expect(target.readRegister('r0')).resolves.toBe(5);

        accessMock.evaluateRegisterValue.mockResolvedValue(undefined);
        await expect(target.readRegister('r0')).resolves.toBeUndefined();

        // NaN from unparseable response should return undefined, not 0
        const errorSpy = jest.spyOn(componentViewerLogger, 'error').mockImplementation(() => {});
        accessMock.evaluateRegisterValue.mockResolvedValue('not_a_number');
        await expect(target.readRegister('r0')).resolves.toBeUndefined();
        errorSpy.mockRestore();

        // Bigint toUint32 helper
        expect(__test__.toUint32(0x1_0000_0000n)).toBe(0n);

        await expect(target.readRegister(undefined as unknown as string)).resolves.toBeUndefined();
    });

    it('skips register reads while running', async () => {
        const tracker = createTrackerWithCallbacks();
        const target = new ScvdDebugTarget();
        target.init(session, tracker as unknown as GDBTargetDebugTracker);
        await tracker._continued?.({ session });

        accessMock.evaluateRegisterValue.mockResolvedValue(1);
        await expect(target.readRegister('r0')).resolves.toBeUndefined();
        expect(accessMock.evaluateRegisterValue).not.toHaveBeenCalled();
    });

    it('covers cache hits, misses, and normalization paths', async () => {
        const tracker = { onContinued: jest.fn(), onStopped: jest.fn() } as unknown as GDBTargetDebugTracker;
        const target = new ScvdDebugTarget();
        target.init(session, tracker);

        (target as unknown as { targetReadCache: TargetReadCache | undefined }).targetReadCache = undefined;
        await target.beginUpdateCycle();

        const cache = new TargetReadCache();
        (target as unknown as { targetReadCache: TargetReadCache | undefined }).targetReadCache = cache;
        cache.write(0x1000, new Uint8Array([1, 2, 3, 4]));
        await expect(target.readMemory(0x1000, 4)).resolves.toEqual(new Uint8Array([1, 2, 3, 4]));

        const readMemoryFromTarget = jest.fn().mockResolvedValue(new Uint8Array([9, 9, 9, 9]));
        (target as unknown as { readMemoryFromTarget: (addr: number | bigint, size: number) => Promise<Uint8Array | undefined> }).readMemoryFromTarget = readMemoryFromTarget;
        await expect(target.readMemory(0x2000, 4)).resolves.toEqual(new Uint8Array([9, 9, 9, 9]));

        await target.readMemory(Number.NaN, 4);
        await target.readMemory(BigInt(Number.MAX_SAFE_INTEGER) + 1n, 4);
        await target.readMemory(123n, 4);
        expect(readMemoryFromTarget).toHaveBeenCalled();
    });

    it('reads memory directly when cache is disabled', async () => {
        const tracker = { onContinued: jest.fn(), onStopped: jest.fn() } as unknown as GDBTargetDebugTracker;
        const target = new ScvdDebugTarget();
        target.init(session, tracker);

        (target as unknown as { targetReadCache: TargetReadCache | undefined }).targetReadCache = undefined;
        accessMock.evaluateMemory.mockResolvedValue('AQIDBA==');

        await expect(target.readMemory(0x1000, 4)).resolves.toEqual(new Uint8Array([1, 2, 3, 4]));
    });

    it('handles batch read merging, no-session, and invalid offsets', async () => {
        const target = new ScvdDebugTarget();
        const empty = await target.readMemoryBatch([]);
        expect(empty.size).toBe(0);

        target.readMemory = jest.fn().mockResolvedValue(new Uint8Array([1, 2])) as unknown as ScvdDebugTarget['readMemory'];
        const single = await target.readMemoryBatch([{ key: 'one', address: 0x10, size: 2 }]);
        expect(single.get('one')).toEqual(new Uint8Array([1, 2]));

        const noSession = new ScvdDebugTarget();
        const missing = await noSession.readMemoryBatch([
            { key: 'a', address: 0x0, size: 1 },
            { key: 'b', address: 0x2, size: 1 },
        ]);
        expect(missing.get('a')).toBeUndefined();
        expect(missing.get('b')).toBeUndefined();

        const tracker = { onContinued: jest.fn(), onStopped: jest.fn() } as unknown as GDBTargetDebugTracker;
        const activeTarget = new ScvdDebugTarget();
        activeTarget.init(session, tracker);
        const readMemory = jest.fn(async (_addr: number | bigint, size: number) => new Uint8Array(size).fill(1));
        activeTarget.readMemory = readMemory as unknown as ScvdDebugTarget['readMemory'];

        const results = await activeTarget.readMemoryBatch([
            { key: 'a', address: 0x1000, size: 4 },
            { key: 'b', address: 0x1004, size: 4 },
            { key: 'c', address: 0x2000, size: 4 },
        ]);
        expect(results.get('a')).toBeDefined();
        expect(results.get('b')).toBeDefined();
        expect(results.get('c')).toBeDefined();

        const activeTarget2 = new ScvdDebugTarget();
        activeTarget2.init(session, tracker);
        const readMemory2 = jest.fn(async (_addr: number | bigint, size: number) => new Uint8Array(Math.max(0, size - 2)));
        activeTarget2.readMemory = readMemory2 as unknown as ScvdDebugTarget['readMemory'];
        const results2 = await activeTarget2.readMemoryBatch([
            { key: 'x', address: 0x3000, size: 4 },
            { key: 'y', address: 0x3004, size: 4 },
        ]);
        expect(results2.get('x')).toBeDefined();
        expect(results2.get('y')).toBeUndefined();

        const activeTarget3 = new ScvdDebugTarget();
        activeTarget3.init(session, tracker);
        const readMemory3 = jest.fn().mockResolvedValueOnce(undefined);
        activeTarget3.readMemory = readMemory3 as unknown as ScvdDebugTarget['readMemory'];
        const results3 = await activeTarget3.readMemoryBatch([
            { key: 'm', address: 0x4000, size: 4 },
            { key: 'n', address: 0x4004, size: 4 },
        ]);
        expect(results3.get('m')).toBeUndefined();
        expect(results3.get('n')).toBeUndefined();
    });

    it('merges contiguous batch requests into a single read', async () => {
        const tracker = { onContinued: jest.fn(), onStopped: jest.fn() } as unknown as GDBTargetDebugTracker;
        const target = new ScvdDebugTarget();
        target.init(session, tracker);

        const readMemory = jest.fn(async (_addr: number | bigint, size: number) => new Uint8Array(size).fill(1));
        target.readMemory = readMemory as unknown as ScvdDebugTarget['readMemory'];

        const results = await target.readMemoryBatch([
            { key: 'a', address: 0x1000, size: 4 },
            { key: 'b', address: 0x1004, size: 4 },
        ]);
        expect(readMemory).toHaveBeenCalledWith(0x1000n, 8);
        expect(results.get('a')).toEqual(new Uint8Array([1, 1, 1, 1]));
        expect(results.get('b')).toEqual(new Uint8Array([1, 1, 1, 1]));
    });

    it('sorts batch requests with identical start addresses', async () => {
        const tracker = { onContinued: jest.fn(), onStopped: jest.fn() } as unknown as GDBTargetDebugTracker;
        const target = new ScvdDebugTarget();
        target.init(session, tracker);

        const readMemory = jest.fn(async (_addr: number | bigint, size: number) => new Uint8Array(size).fill(2));
        target.readMemory = readMemory as unknown as ScvdDebugTarget['readMemory'];

        const results = await target.readMemoryBatch([
            { key: 'a', address: 0x2000, size: 4 },
            { key: 'b', address: 0x2000, size: 4 },
        ]);

        expect(results.get('a')).toEqual(new Uint8Array([2, 2, 2, 2]));
        expect(results.get('b')).toEqual(new Uint8Array([2, 2, 2, 2]));
    });

    it('sorts batch requests when addresses are out of order', async () => {
        const tracker = { onContinued: jest.fn(), onStopped: jest.fn() } as unknown as GDBTargetDebugTracker;
        const target = new ScvdDebugTarget();
        target.init(session, tracker);

        const readMemory = jest.fn(async (_addr: number | bigint, size: number) => new Uint8Array(size).fill(4));
        target.readMemory = readMemory as unknown as ScvdDebugTarget['readMemory'];

        const results = await target.readMemoryBatch([
            { key: 'b', address: 0x2004, size: 4 },
            { key: 'a', address: 0x2000, size: 4 },
        ]);

        expect(results.get('a')).toEqual(new Uint8Array([4, 4, 4, 4]));
        expect(results.get('b')).toEqual(new Uint8Array([4, 4, 4, 4]));
    });

    it('normalizes bigint batch addresses when merging reads', async () => {
        const tracker = { onContinued: jest.fn(), onStopped: jest.fn() } as unknown as GDBTargetDebugTracker;
        const target = new ScvdDebugTarget();
        target.init(session, tracker);

        const readMemory = jest.fn(async (_addr: number | bigint, size: number) => new Uint8Array(size).fill(1));
        target.readMemory = readMemory as unknown as ScvdDebugTarget['readMemory'];

        const results = await target.readMemoryBatch([
            { key: 'a', address: 0x1000n, size: 4 },
            { key: 'b', address: 0x1004n, size: 4 },
        ]);

        expect(readMemory).toHaveBeenCalledWith(0x1000n, 8);
        expect(results.get('a')).toBeDefined();
        expect(results.get('b')).toBeDefined();
    });

    it('handles overlapping batch requests and non-merge timing', async () => {
        const tracker = { onContinued: jest.fn(), onStopped: jest.fn() } as unknown as GDBTargetDebugTracker;
        const target = new ScvdDebugTarget();
        target.init(session, tracker);

        const readMemory = jest.fn(async (_addr: number | bigint, size: number) => new Uint8Array(size).fill(2));
        target.readMemory = readMemory as unknown as ScvdDebugTarget['readMemory'];

        const results = await target.readMemoryBatch([
            { key: 'a', address: 0x2000, size: 8 },
            { key: 'b', address: 0x2002, size: 2 },
        ]);
        expect(readMemory).toHaveBeenCalledWith(0x2000n, 8);
        expect(results.get('b')).toEqual(new Uint8Array([2, 2]));
    });

    it('skips timing stats when perf is disabled', async () => {
        const tracker = { onContinued: jest.fn(), onStopped: jest.fn() } as unknown as GDBTargetDebugTracker;
        const target = new ScvdDebugTarget();
        target.init(session, tracker);
        (target as unknown as { targetReadCache: TargetReadCache | undefined }).targetReadCache = undefined;

        const stats = await import('../../stats-config') as { perf: { isBackendEnabled: () => boolean; setBackendEnabled: (v: boolean) => void } };
        const prev = stats.perf.isBackendEnabled();
        stats.perf.setBackendEnabled(false);

        accessMock.evaluateMemory.mockResolvedValue('AQIDBA==');
        await expect(target.readMemory(0x1000, 4)).resolves.toEqual(new Uint8Array([1, 2, 3, 4]));

        stats.perf.setBackendEnabled(prev);
    });

    it('filters zero-sized requests during batch reads', async () => {
        const tracker = { onContinued: jest.fn(), onStopped: jest.fn() } as unknown as GDBTargetDebugTracker;
        const target = new ScvdDebugTarget();
        target.init(session, tracker);

        target.readMemory = jest.fn(async (_addr: number | bigint, size: number) => new Uint8Array(size).fill(3)) as unknown as ScvdDebugTarget['readMemory'];

        const results = await target.readMemoryBatch([
            { key: 'zero', address: 0x3000, size: 0 },
            { key: 'ok', address: 0x3004, size: 4 },
        ]);

        expect(results.get('zero')).toBeUndefined();
        expect(results.get('ok')).toEqual(new Uint8Array([3, 3, 3, 3]));
    });

    it('reads without perf hooks when stats are disabled', async () => {
        const tracker = { onContinued: jest.fn(), onStopped: jest.fn() } as unknown as GDBTargetDebugTracker;

        jest.resetModules();
        const accessLocal = {
            setActiveSession: jest.fn(),
            evaluateSymbolAddress: jest.fn(),
            evaluateSymbolName: jest.fn(),
            evaluateSymbolContext: jest.fn(),
            evaluateNumberOfArrayElements: jest.fn(),
            evaluateSymbolSize: jest.fn(),
            evaluateMemory: jest.fn().mockResolvedValue('AQID'),
            evaluateRegisterValue: jest.fn(),
        };
        jest.doMock('../../component-viewer-target-access', () => ({
            ComponentViewerTargetAccess: jest.fn(() => accessLocal),
        }));
        jest.doMock('../../stats-config', () => ({
            perf: undefined,
            targetReadStats: undefined,
            targetReadTimingStats: undefined,
        }));

        const mod = await import('../../scvd-debug-target');
        const target = new mod.ScvdDebugTarget();
        target.init(session, tracker);
        (target as unknown as { targetReadCache: TargetReadCache | undefined }).targetReadCache = undefined;

        await target.readMemory(0x1000, 3);
    });

    it('covers cache-disabled initialization and readMemoryFromTarget timing', async () => {
        const target = new ScvdDebugTarget();
        const tracker = { onContinued: jest.fn(), onStopped: jest.fn() } as unknown as GDBTargetDebugTracker;
        target.init(session, tracker);

        const readMemoryFromTarget = (target as unknown as {
            readMemoryFromTarget: (addr: number | bigint, size: number) => Promise<Uint8Array | undefined>;
        }).readMemoryFromTarget.bind(target);

        accessMock.evaluateMemory.mockResolvedValue('AQIDBA==');
        const data = await readMemoryFromTarget(0x1000, 4);
        expect(data).toEqual(new Uint8Array([1, 2, 3, 4]));

        accessMock.evaluateMemory.mockResolvedValue(123);
        await expect(readMemoryFromTarget(0x1000, 4)).resolves.toBeUndefined();
    });

    it('skips readMemory for zero-sized batch entries and respects gaps', async () => {
        const tracker = { onContinued: jest.fn(), onStopped: jest.fn() } as unknown as GDBTargetDebugTracker;
        const target = new ScvdDebugTarget();
        target.init(session, tracker);
        target.readMemory = jest.fn().mockResolvedValue(new Uint8Array([1, 2, 3, 4])) as unknown as ScvdDebugTarget['readMemory'];

        const results = await target.readMemoryBatch([
            { key: 'zero', address: 0x1000, size: 0 },
        ]);
        expect(results.get('zero')).toBeUndefined();

        const results2 = await target.readMemoryBatch([
            { key: 'a', address: 0x1000, size: 4 },
            { key: 'b', address: 0x1010, size: 4 },
        ]);
        expect(results2.get('a')).toBeDefined();
        expect(results2.get('b')).toBeDefined();
    });

    it('constructs targets without cache when disabled', async () => {
        jest.resetModules();
        jest.doMock('../../component-viewer-config', () => ({ TARGET_READ_CACHE_ENABLED: false }));
        const mod = await import('../../scvd-debug-target');
        const target = new mod.ScvdDebugTarget();
        expect((target as unknown as { targetReadCache?: TargetReadCache }).targetReadCache).toBeUndefined();
        jest.dontMock('../../component-viewer-config');
    });

    it('throws when no base64 decoder is available', () => {
        const target = new ScvdDebugTarget();
        const globalWithBuffer = global as unknown as { Buffer: typeof Buffer | undefined; atob: ((value: string) => string) | undefined };
        const origBuffer = globalWithBuffer.Buffer;
        const origAtob = globalWithBuffer.atob;
        // Remove decoders
        globalWithBuffer.Buffer = undefined;
        globalWithBuffer.atob = undefined;
        const errorSpy = jest.spyOn(componentViewerLogger, 'error').mockImplementation(() => {});
        expect(target.decodeGdbData('AQID')).toBeUndefined();
        expect(errorSpy).toHaveBeenCalledWith('ScvdDebugTarget.decodeGdbData: no base64 decoder available in this environment');
        errorSpy.mockRestore();
        // restore
        globalWithBuffer.Buffer = origBuffer;
        globalWithBuffer.atob = origAtob;
    });
});
