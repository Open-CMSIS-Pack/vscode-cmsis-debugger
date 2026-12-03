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

import { componentViewerLogger } from '../../logger';
import { DataAccessHost, EvalValue, ModelHost, RefContainer, ScalarType } from './parser-evaluator/model-host';
import type { IntrinsicProvider } from './parser-evaluator/intrinsics';
import { decodeBytesToValue, leBigIntToBytes, leIntToBytes } from './data-host/byte-encoding';
import { ScvdNode } from './model/scvd-node';
import { MemoryHost } from './data-host/memory-host';
import { RegisterHost } from './data-host/register-host';
import { ScvdDebugTarget } from './scvd-debug-target';
import { FormatSegment } from './parser-evaluator/parser';
import { FormatTypeInfo, ScvdFormatSpecifier } from './model/scvd-format-specifier';
import { ScvdMember } from './model/scvd-member';
import { ScvdVar } from './model/scvd-var';
import { perf } from './stats-config';
import { ScvdEvalInterfaceCache } from './scvd-eval-interface-cache';
import { ScvdComponentViewer } from './model/scvd-component-viewer';
import { ScvdTypedef } from './model/scvd-typedef';
import { InterruptHost } from './data-host/interrupt-host';

export class ScvdEvalInterface implements ModelHost, DataAccessHost, IntrinsicProvider {
    private static readonly INVALID_ADDR_MIN = 0xFFFFFFF0;
    private _registerCache: RegisterHost;
    private _memHost: MemoryHost;
    private _debugTarget: ScvdDebugTarget;
    private _formatSpecifier: ScvdFormatSpecifier;
    private _caches = new ScvdEvalInterfaceCache();
    private _scalarTypeCache = new Map<string, ScalarType>();
    private _interruptHost: InterruptHost;

    constructor(
        memHost: MemoryHost,
        regHost: RegisterHost,
        debugTarget: ScvdDebugTarget,
        formatterSpecifier: ScvdFormatSpecifier,
        interruptHost: InterruptHost
    ) {
        this._memHost = memHost;
        this._registerCache = regHost;
        this._debugTarget = debugTarget;
        this._formatSpecifier = formatterSpecifier;
        this._interruptHost = interruptHost;
    }

    public resetPrintfCache(): void {
        this._caches.clearPrintf();
        componentViewerLogger.trace('[ScvdEvalInterface] Reset printf cache');
    }

    public resetEvalCaches(): void {
        this._caches.clearAll();
        this._registerCache.clear();
        componentViewerLogger.trace('[ScvdEvalInterface] Reset all caches');
    }

    private normalizeScalarType(raw: string | ScalarType | undefined): ScalarType | undefined {
        if (!raw) {
            return undefined;
        }
        if (typeof raw !== 'string') {
            return raw;
        }

        // Check cache first
        const cached = this._scalarTypeCache.get(raw);
        if (cached) {
            return cached;
        }

        const trimmed = raw.trim();
        const lower = trimmed.toLowerCase();
        let kind: ScalarType['kind'] = 'int';
        if (lower.includes('uint') || lower.includes('unsigned')) {
            kind = 'uint';
        } else if (lower.includes('float') || lower.includes('double')) {
            kind = 'float';
        }

        const out: ScalarType = { kind, name: trimmed };
        const bits = lower.match(/(8|16|32|64)/);
        if (bits) {
            out.bits = parseInt(bits[1], 10);
        }

        // Cache result
        this._scalarTypeCache.set(raw, out);
        return out;
    }

    private async getScalarInfo(container: RefContainer): Promise<FormatTypeInfo & { widthBytes?: number }> {
        const currentRef = container.current ?? container.base;

        // Early returns for known cases
        if (currentRef?.name === '_addr') {
            return { kind: 'unknown', bits: 32, widthBytes: 4 };
        }

        // Parallelize async operations
        const [rawType, arrayCount] = await Promise.all([
            this.getValueType(container),
            typeof currentRef?.getArraySize === 'function' ? currentRef.getArraySize() : Promise.resolve(undefined)
        ]);

        const scalar = this.normalizeScalarType(rawType);
        const kind = scalar?.kind ?? 'unknown';

        if (arrayCount && arrayCount > 1) {
            return { kind, bits: 32, widthBytes: 4 };
        }

        // Determine element width: prefer target size, then container hint, then byte-width helper.
        // Only query target size if we have a resolved reference (not just the base container)
        let widthBytes: number | undefined;
        if (container.current && currentRef?.getTargetSize) {
            widthBytes = await currentRef.getTargetSize();
        }
        if ((!widthBytes || widthBytes <= 0) && container.widthBytes) {
            widthBytes = container.widthBytes;
        }
        // Only call getByteWidth if we have a resolved reference (not just the base container)
        if ((!widthBytes || widthBytes <= 0) && currentRef && container.current) {
            const w = await this.getByteWidth(currentRef);
            if (typeof w === 'number' && w > 0) {
                widthBytes = w;
            }
        }

        // Only pad numbers.
        let bits: number | undefined;
        const isScalar = kind === 'int' || kind === 'uint' || kind === 'float';

        if (isScalar) {
            bits = scalar?.bits;
            if (bits === undefined && widthBytes && widthBytes > 0) {
                bits = widthBytes * 8;
            }
            if (bits === undefined) {
                bits = 32;
            }
            if (bits > 64) {
                bits = 64;
            }
        } else {
            bits = 32; // default padding for unknown/non-scalar
        }

        const info: FormatTypeInfo & { widthBytes?: number } = { kind, bits };
        if (widthBytes !== undefined) {
            info.widthBytes = widthBytes;
        }
        return info;
    }

    private async readBytesFromPointer(address: number, length: number): Promise<Uint8Array | undefined> {
        if (!Number.isFinite(address) || length <= 0) {
            return undefined;
        }
        if (address === 0 || address >= ScvdEvalInterface.INVALID_ADDR_MIN) {
            return undefined;
        }
        return this._debugTarget.readMemory(address >>> 0, length);
    }

    private normalizeName(name: string | undefined): string | undefined {
        const trimmed = name?.trim();
        return trimmed && trimmed.length > 0 ? trimmed : undefined;
    }

    private async findSymbolAddressNormalized(name: string | undefined, existCheck: boolean = false): Promise<number | undefined> {
        const normalized = this.normalizeName(name);
        if (!normalized) {
            return undefined;
        }
        return this._debugTarget.findSymbolAddress(normalized, existCheck);
    }

    // ---------------- Host Interface: model + data access ----------------
    public async getSymbolRef(container: RefContainer, name: string, _forWrite?: boolean): Promise<ScvdNode | undefined> {
        if (this._caches.hasSymbolRef(container.base, name)) {
            return this._caches.getSymbolRef(container.base, name);
        }
        const modelStart = perf?.start() ?? 0;
        const ref = container.base.getSymbol?.(name);
        perf?.end(modelStart, 'modelGetSymbolMs', 'modelGetSymbolCalls');
        this._caches.setSymbolRef(container.base, name, ref);
        return ref;
    }

    public async getMemberRef(container: RefContainer, property: string, _forWrite?: boolean): Promise<ScvdNode | undefined> {
        const base = container.current;
        if (!base) {
            return undefined;
        }
        if (this._caches.hasMemberRef(base, property)) {
            return this._caches.getMemberRef(base, property);
        }
        const modelStart = perf?.start() ?? 0;
        const ref = base.getMember(property);
        perf?.end(modelStart, 'modelGetMemberMs', 'modelGetMemberCalls');
        this._caches.setMemberRef(base, property, ref);
        return ref;
    }

    public async resolveColonPath(_container: RefContainer, parts: string[]): Promise<EvalValue> {
        // ColonPath in general expression context (not inside __Offset_of)
        // Example: typedef:member evaluates to the offset value itself

        if (parts.length === 2) {
            const [typedefName, memberName] = parts;
            const colonPath = `${typedefName}:${memberName}`;

            // Reuse __Offset_of logic which handles typedef:member resolution
            const offset = await this.__Offset_of(_container, colonPath);
            return offset;
        }

        // 3-part colon path: typedef:member:enumName → numeric enum value
        if (parts.length === 3) {
            const [typedefName, memberName, enumName] = parts;
            return this.resolveEnumValue(_container, typedefName, memberName, enumName);
        }

        componentViewerLogger.warn(`[resolveColonPath] Unsupported colon path format with ${parts.length} parts: ${parts.join(':')}`);
        return undefined;
    }

    /**
     * Resolve a 3-part colon path `typedef:member:enumName` to the numeric enum value.
     * E.g. `TCP_INFO4:State:Closed` → 1
     */
    private async resolveEnumValue(_container: RefContainer, typedefName: string, memberName: string, enumName: string): Promise<EvalValue> {
        // Navigate to the root ScvdComponentViewer
        let root: ScvdNode = _container.base;
        while (root.parent !== undefined) {
            root = root.parent;
        }

        if (!(root instanceof ScvdComponentViewer)) {
            componentViewerLogger.error('[resolveEnumValue] Root is not ScvdComponentViewer');
            return undefined;
        }

        const typedefs = root.typedefs;
        if (!typedefs || !typedefs.typedef) {
            componentViewerLogger.error('[resolveEnumValue] No typedefs found in component viewer');
            return undefined;
        }

        const typedef = typedefs.typedef.find((td: ScvdTypedef) => td.name === typedefName);
        if (!typedef) {
            componentViewerLogger.error(`[resolveEnumValue] Typedef "${typedefName}" not found`);
            return undefined;
        }

        const memberRef = typedef.getMember(memberName);
        if (!memberRef || !(memberRef instanceof ScvdMember)) {
            componentViewerLogger.error(`[resolveEnumValue] Member "${memberName}" not found in typedef "${typedefName}"`);
            return undefined;
        }

        // Find the enum by name within the member
        const enumItem = memberRef.enum.find(e => e.name === enumName);
        if (!enumItem) {
            componentViewerLogger.error(`[resolveEnumValue] Enum "${enumName}" not found in member "${memberName}" of typedef "${typedefName}"`);
            return undefined;
        }

        const value = await enumItem.value?.getValue();
        if (typeof value !== 'number') {
            componentViewerLogger.warn(`[resolveEnumValue] Enum "${enumName}" value is not a number: ${value}`);
            return undefined;
        }

        return value;
    }

    public async getElementRef(ref: ScvdNode): Promise<ScvdNode | undefined> {
        return ref.getElementRef();
    }

    // Optional helper used by the evaluator
    // Returns the byte width of a ref (scalars, structs, arrays – host-defined).
    // getTargetSize, getTypeSize, getVirtualSize
    public async getByteWidth(ref: ScvdNode): Promise<number | undefined> {
        if (this._caches.hasByteWidth(ref)) {
            return this._caches.getByteWidth(ref);
        }
        const isPointer = ref.getIsPointer();
        if (isPointer) {
            this._caches.setByteWidth(ref, 4);
            return 4;   // pointer size
        }
        const size = await ref.getTargetSize();
        const numOfElements = await ref.getArraySize();

        if (size !== undefined) {
            const width = numOfElements ? size * numOfElements : size;
            if (width > 0) {
                this._caches.setByteWidth(ref, width);
            }
            return width;
        }
        componentViewerLogger.error(`ScvdEvalInterface.getByteWidth: size undefined for ${ref.getDisplayLabel()}`);
        return undefined;
    }

    /* bytes per element (including any padding/alignment inside the array layout).
       Stride only answers: “how far do I move to get from element i to i+1?”
    */
    public async getElementStride(ref: ScvdNode): Promise<number> {
        const isPointer = ref.getIsPointer();
        if (isPointer) {
            return 4;   // pointer size
        }
        const stride = await ref.getVirtualSize();
        if (stride !== undefined) {
            return stride;
        }
        const size = await ref.getTargetSize();
        if (size !== undefined) {
            return size;
        }
        componentViewerLogger.error(`ScvdEvalInterface.getElementStride: size/stride undefined for ${ref.getDisplayLabel()}`);
        return 0;
    }

    public async getMemberOffset(_base: ScvdNode, member: ScvdNode): Promise<number | undefined> {
        if (this._caches.hasMemberOffset(member)) {
            return this._caches.getMemberOffset(member);
        }
        const modelStart = perf?.start() ?? 0;
        const offset = await member.getMemberOffset();
        perf?.end(modelStart, 'modelGetMemberOffsetMs', 'modelGetMemberOffsetCalls');
        if (offset === undefined) {
            componentViewerLogger.error(`ScvdEvalInterface.getMemberOffset: offset undefined for ${member.getDisplayLabel()}`);
            return undefined;
        }
        this._caches.setMemberOffset(member, offset);
        return offset;
    }

    public async getValueType(container: RefContainer): Promise<string | ScalarType | undefined> {
        const base = container.current;
        const type = base?.getValueType();
        if (type !== undefined) {
            return type;
        }
        return undefined;
    }

    /* ---------------- Read/Write via caches ---------------- */
    public async readValue(container: RefContainer): Promise<EvalValue> {
        const perfStartTime = perf?.start() ?? 0;
        const varName = container.anchor?.name ?? '?';
        const offset = container.offsetBytes ?? 0;
        const width = container.widthBytes ?? 0;
        componentViewerLogger.trace(`[ScvdEvalInterface.readValue] container: var="${varName}" offset=${offset} width=${width}`);
        try {
            if (!varName || varName === '?' || width <= 0) {
                return undefined;
            }
            const raw = this._memHost.read(varName, offset, width);
            if (!raw) {
                return undefined;
            }
            const value = decodeBytesToValue(raw, width, container.valueType);
            componentViewerLogger.trace(`[ScvdEvalInterface.readValue] → ${value}`);
            return value;
        } catch (e) {
            componentViewerLogger.error(`ScvdEvalInterface.readValue: exception for container with base=${container.base.getDisplayLabel()}: ${e}`);
            return undefined;
        } finally {
            perf?.end(perfStartTime, 'evalReadMs', 'evalReadCalls');
        }
    }

    public async writeValue(container: RefContainer, value: EvalValue): Promise<EvalValue> {
        const perfStartTime = perf?.start() ?? 0;
        const varName = container.anchor?.name ?? '?';
        const offset = container.offsetBytes ?? 0;
        const width = container.widthBytes ?? 0;
        componentViewerLogger.trace(`[ScvdEvalInterface.writeValue] container: var="${varName}" offset=${offset} width=${width} value=${value}`);
        try {
            if (!varName || varName === '?' || width <= 0) {
                return undefined;
            }
            const buf = this.encodeEvalValue(value, width);
            if (!buf) {
                componentViewerLogger.error('writeValue: unsupported value type');
                return undefined;
            }
            this._memHost.write(varName, offset, buf, width);
            return value;
        } catch (e) {
            componentViewerLogger.error(`ScvdEvalInterface.writeValue: exception for container with base=${container.base.getDisplayLabel()}: ${e}`);
            return undefined;
        } finally {
            perf?.end(perfStartTime, 'evalWriteMs', 'evalWriteCalls');
        }
    }

    /** Encode an EvalValue to exactly `widthBytes` LE bytes for writing. */
    private encodeEvalValue(value: EvalValue, widthBytes: number): Uint8Array | undefined {
        if (value instanceof Uint8Array) {
            if (value.length === widthBytes) {
                return value;
            }
            const buf = new Uint8Array(widthBytes);
            buf.set(value.subarray(0, widthBytes), 0);
            return buf;
        }
        if (typeof value === 'boolean') {
            return leIntToBytes(value ? 1 : 0, widthBytes);
        }
        if (typeof value === 'number') {
            return leIntToBytes(Math.trunc(value), widthBytes);
        }
        if (typeof value === 'bigint') {
            return leBigIntToBytes(value, widthBytes);
        }
        return undefined;
    }

    /* ---------------- Intrinsics ---------------- */

    public async __FindSymbol(symbolName: string): Promise<number | undefined> {
        const perfStartTime = perf?.start() ?? 0;
        try {
            return this.findSymbolAddressNormalized(symbolName);
        } finally {
            perf?.end(perfStartTime, 'symbolFindMs', 'symbolFindCalls');
        }
    }

    public async __GetRegVal(regName: string): Promise<number | bigint | undefined> {
        const normalized = this.normalizeName(regName);
        if (!normalized) {
            return undefined;
        }
        const cachedRegVal = this._registerCache.read(normalized);
        if (cachedRegVal === undefined) {
            const value = await this._debugTarget.readRegister(normalized);
            if (value === undefined) {
                return undefined;
            }
            this._registerCache.write(normalized, value);
            return value;
        }
        return cachedRegVal;
    }

    public async __Symbol_exists(symbol: string): Promise<number | undefined> {
        const found = await this.findSymbolAddressNormalized(symbol, true);
        return found !== undefined ? 1 : 0;
    }

    /**
     * Free space is the consecutive fill bytes following the reserved magic word.
     * Pass the same value for both patterns to scan from the base without a reserved word.
     * The packed result contains used bytes, including the reserved word, in bits 0..19,
     * the used percentage of the scan range in bits 20..27, and the overflow flag in bit 31.
     * A mismatched magic word sets overflow and makes the entire range used.
     * Returns undefined if memory cannot be read or the range contains only part of a required magic word.
     */
    public async __CalcMemUsed(stackAddress: number, stackSize: number, fillPattern: number, magicValue: number): Promise<number | undefined> {
        const memUsed = await this._debugTarget.calculateMemoryUsage(
            stackAddress,
            stackSize,
            fillPattern,
            magicValue
        );
        return memUsed;
    }

    // Number of elements of an array defined by a symbol in user application.
    public async __size_of(symbol: string): Promise<number | undefined> {
        const perfStartTime = perf?.start() ?? 0;
        try {
            // __size_of must return the number of elements, not byte count:
            //   - arrays:  element count  (sizeof(x) / sizeof(x[0]))
            //   - scalars: 1              (sizeof(x) / sizeof(x[0]) == 1)
            // getNumArrayElements evaluates sizeof(x)/sizeof(x[0]) in GDB, which
            // is correct for both cases.  getSymbolSize evaluates sizeof(x) which
            // returns total byte size and must NOT be used here.
            const arrayElements = await this._debugTarget.getNumArrayElements(symbol);
            if (arrayElements !== undefined) {
                return arrayElements;
            }
            return undefined;
        } finally {
            perf?.end(perfStartTime, 'symbolSizeMs', 'symbolSizeCalls');
        }
    }

    public async __Offset_of(container: RefContainer, typedefMember: string): Promise<number | undefined> {
        const perfStartTime = perf?.start() ?? 0;
        try {
            // Handle both "member" and "typedef:member" formats
            const parts = typedefMember.split(':');

            if (parts.length === 1) {
                // Simple member lookup from current container
                const memberRef = container.base.getMember(typedefMember);
                if (memberRef) {
                    const offset = await memberRef.getMemberOffset();
                    return offset;
                }
                return undefined;
            }

            if (parts.length === 2) {
                // ColonPath format: "TypedefName:MemberName"
                const [typedefName, memberName] = parts;

                // Find the root ScvdComponentViewer to access typedefs
                let root: ScvdNode = container.base;
                while (root.parent !== undefined) {
                    root = root.parent;
                }

                // Navigate to typedefs and find the specified typedef
                if (!(root instanceof ScvdComponentViewer)) {
                    componentViewerLogger.error('[__Offset_of] Root is not ScvdComponentViewer');
                    return undefined;
                }

                const typedefs = root.typedefs;
                if (!typedefs || !typedefs.typedef) {
                    componentViewerLogger.error('[__Offset_of] No typedefs found in component viewer');
                    return undefined;
                }

                const typedef = typedefs.typedef.find((td: ScvdTypedef) => td.name === typedefName);
                if (!typedef) {
                    componentViewerLogger.error(`[__Offset_of] Typedef "${typedefName}" not found`);
                    return undefined;
                }

                // Get the member from the typedef
                const memberRef = typedef.getMember(memberName);
                if (!memberRef) {
                    componentViewerLogger.error(`[__Offset_of] Member "${memberName}" not found in typedef "${typedefName}"`);
                    return undefined;
                }

                const offset = await memberRef.getMemberOffset();
                if (offset === undefined) {
                    componentViewerLogger.warn(`[__Offset_of] Member "${memberName}" in typedef "${typedefName}" has undefined offset`);
                }
                return offset;
            }

            componentViewerLogger.error(`[__Offset_of] Invalid format: "${typedefMember}". Expected "member" or "typedef:member"`);
            return undefined;
        } finally {
            perf?.end(perfStartTime, 'symbolOffsetMs', 'symbolOffsetCalls');
        }
    }

    public async __Running(): Promise<number | undefined> {
        const isRunning = await this._debugTarget.getTargetIsRunning();
        return isRunning ? 1 : 0;
    }

    public async _count(container: RefContainer): Promise<number | undefined> {
        const base = container.current;
        const name = base?.name;
        if (name !== undefined) {
            const count = this._memHost.getArrayElementCount(name);  // TOIMPL: this works only for <readlist>, must add for <read>
            componentViewerLogger.trace(`[ScvdEvalInterface._count] var="${name}" → ${count}`);
            return count;
        }
        return undefined;
    }

    public async _addr(container: RefContainer): Promise<number | undefined> {
        const base = container.current;
        const name = base?.name;
        const index = container.index ?? 0;
        if (name !== undefined) {
            const addr = this._memHost.getElementTargetBase(name, index);
            componentViewerLogger.trace(`[ScvdEvalInterface._addr] var="${name}" index=${index} → 0x${addr?.toString(16)}`);
            return addr;
        }
        return undefined;
    }

    public async formatPrintf(spec: FormatSegment['spec'], value: EvalValue, container: RefContainer): Promise<string | undefined> {
        const perfStartTime = perf?.start() ?? 0;
        perf?.recordPrintfSpec(spec);
        perf?.recordPrintfValueType(value);
        try {
            const base = container.current;
            const formatRef = container.origin ?? base;
            const typeInfo = await this.getScalarInfo(container);

            // Try cache lookup for cacheable formats
            const cached = this.tryGetCachedPrintf(spec, value, typeInfo);
            if (cached !== undefined) {
                return cached;
            }

            switch (spec) {
                case 'C': {
                    // TOIMPL: include file/line context when targetAccess exposes it (e.g., GDB "info line *addr").
                    return this.formatSymbolFromAddress(spec, value, typeInfo, true);
                }
                case 'S': {
                    return this.formatSymbolFromAddress(spec, value, typeInfo, false);
                }
                case 'E': {
                    const memberItem = formatRef?.castToDerived(ScvdMember);
                    const varItem = formatRef?.castToDerived(ScvdVar);
                    const enumItem = typeof value === 'number'
                        ? await (memberItem?.getEnum(value) ?? varItem?.getEnum(value))
                        : undefined;
                    const enumStr = await enumItem?.getGuiName();
                    if (typeof value === 'number' && enumStr !== undefined) {
                        const enumKey = this.makePrintfCacheKey('E', value, typeInfo, enumStr);
                        const cached = this._caches.getPrintf(enumKey);
                        if (cached !== undefined) {
                            perf?.recordPrintfCacheHit();
                            return cached;
                        }
                        perf?.recordPrintfCacheMiss();
                    }
                    const opts: { typeInfo: FormatTypeInfo; allowUnknownSpec: true; enumText?: string } = { typeInfo, allowUnknownSpec: true };
                    if (enumStr !== undefined) {
                        opts.enumText = enumStr;
                    }
                    const formatted = this._formatSpecifier.format(spec, value, opts);
                    if (typeof value === 'number' && enumStr !== undefined) {
                        this._caches.setPrintf(this.makePrintfCacheKey('E', value, typeInfo, enumStr), formatted);
                    }
                    return formatted;
                }
                case 'I':
                case 'J': {
                    return this.formatIpAddress(spec, value, container, typeInfo, spec === 'I' ? 4 : 16);
                }
                case 'Q': {
                    // Interrupt number → name lookup (lazy-loaded from Peripheral Inspector API)
                    if (typeof value === 'number') {
                        const name = await this._interruptHost.getName(value);
                        if (name) {
                            return name;
                        }
                    }
                    // Fallback: show IRQ_<number> or the raw value
                    return typeof value === 'number' ? `IRQ_${value}` : String(value);
                }
                case 'x': {
                    let n = this.toNumeric(value);
                    if (typeof n === 'number') {
                        n = Math.trunc(n);
                    }
                    const formatted = this._formatSpecifier.format(spec, n, { typeInfo, allowUnknownSpec: true });
                    this.storePrintfCache(spec, value, typeInfo, formatted);
                    return formatted;
                }
                case 'N':
                case 'U': {
                    return this.formatStringFromPointer(spec, value, typeInfo, spec === 'N' ? 1 : 2);
                }
                case 't': {
                    if (typeof value === 'string') {
                        const formatted = this._formatSpecifier.format(spec, value, { typeInfo, allowUnknownSpec: true });
                        this.storePrintfTextCache(spec, value, formatted);
                        return formatted;
                    }
                    if (value instanceof Uint8Array) {
                        return this._formatSpecifier.format(spec, this.ensureNullTerminated(value), { typeInfo, allowUnknownSpec: true });
                    }
                    const tAnchor = container.anchor ?? base;
                    const tWidth = container.widthBytes ?? typeInfo.widthBytes;
                    if (tAnchor?.name && tWidth && tWidth > 0) {
                        const raw = this._memHost.read(tAnchor.name, container.offsetBytes ?? 0, tWidth);
                        if (raw) {
                            return this._formatSpecifier.format(spec, this.ensureNullTerminated(raw), { typeInfo, allowUnknownSpec: true });
                        }
                    }
                    return this._formatSpecifier.format(spec, value, { typeInfo, allowUnknownSpec: true });
                }
                case 'M': {
                    if (value instanceof Uint8Array) {
                        return this._formatSpecifier.format(spec, value, { typeInfo, allowUnknownSpec: true });
                    }
                    const mAnchor = container.anchor ?? base;
                    const mWidth = container.widthBytes ?? typeInfo.widthBytes ?? 6;
                    if (mAnchor?.name && mWidth > 0) {
                        const raw = this._memHost.read(mAnchor.name, container.offsetBytes ?? 0, mWidth);
                        if (raw) {
                            return this._formatSpecifier.format(spec, raw, { typeInfo, allowUnknownSpec: true });
                        }
                    }
                    const isPointer = formatRef?.getIsPointer?.() ?? false;
                    if (isPointer && typeof value === 'number') {
                        const buf = await this.readBytesFromPointer(value, 6);
                        return this._formatSpecifier.format(spec, buf ?? value, { typeInfo, allowUnknownSpec: true });
                    }
                    return this._formatSpecifier.format(spec, value, { typeInfo, allowUnknownSpec: true });
                }
                default: {
                    const formatted = this._formatSpecifier.format(spec, value, { typeInfo, allowUnknownSpec: true });
                    this.storePrintfCache(spec, value, typeInfo, formatted);
                    return formatted;
                }
            }
        } finally {
            perf?.end(perfStartTime, 'printfMs', 'printfCalls');
        }
    }

    /**
     * Try to get a cached formatted value for cacheable format specifiers.
     * Returns undefined if not cacheable or not in cache.
     */
    private tryGetCachedPrintf(spec: FormatSegment['spec'], value: EvalValue, typeInfo: FormatTypeInfo): string | undefined {
        const cacheableNumber =
            (spec === 'd' || spec === 'u' || spec === 'x') &&
            (typeof value === 'number' ? Number.isFinite(value) : typeof value === 'bigint');
        const cacheableText = spec === 't' && typeof value === 'string';

        if (cacheableNumber) {
            const numericValue = value as number | bigint;
            const key = this.makePrintfCacheKey(spec, numericValue, typeInfo);
            const cached = this._caches.getPrintf(key);
            if (cached !== undefined) {
                perf?.recordPrintfCacheHit();
                return cached;
            }
            perf?.recordPrintfCacheMiss();
        } else if (cacheableText) {
            const key = this.makePrintfTextCacheKey(spec, value);
            const cached = this._caches.getPrintf(key);
            if (cached !== undefined) {
                perf?.recordPrintfCacheHit();
                return cached;
            }
            perf?.recordPrintfCacheMiss();
        }
        return undefined;
    }

    /**
     * Format IP address (%I for IPv4, %J for IPv6).
     */
    private async formatIpAddress(
        spec: FormatSegment['spec'],
        value: EvalValue,
        container: RefContainer,
        typeInfo: FormatTypeInfo,
        byteCount: number
    ): Promise<string | undefined> {
        if (value instanceof Uint8Array) {
            return this._formatSpecifier.format(spec, value, { typeInfo, allowUnknownSpec: true });
        }
        if (typeof value === 'number') {
            const buf = await this.readBytesFromAnchorOrPointer(container, value, byteCount);
            return this._formatSpecifier.format(spec, buf ?? value, { typeInfo, allowUnknownSpec: true });
        }
        return this._formatSpecifier.format(spec, value, { typeInfo, allowUnknownSpec: true });
    }

    /**
     * Format string from pointer (%N for ASCII, %U for UTF-16).
     */
    private async formatStringFromPointer(
        spec: FormatSegment['spec'],
        value: EvalValue,
        typeInfo: FormatTypeInfo,
        bytesPerChar: number
    ): Promise<string | undefined> {
        if (typeof value === 'number' && Number.isInteger(value)) {
            const data = await this._debugTarget.readUint8ArrayStrFromPointer(value, bytesPerChar, 260 - 4);
            if (data !== undefined) {
                return this._formatSpecifier.format(spec, data, { typeInfo, allowUnknownSpec: true });
            }
        }
        return this._formatSpecifier.format(spec, value, { typeInfo, allowUnknownSpec: true });
    }

    /**
     * Format a symbol name or context from an address.
     * Used by %C (with context) and %S (name only) format specifiers.
     */
    private async formatSymbolFromAddress(
        spec: FormatSegment['spec'],
        value: EvalValue,
        typeInfo: FormatTypeInfo,
        includeContext: boolean
    ): Promise<string | undefined> {
        const addr = typeof value === 'number' ? value : undefined;
        if (addr === undefined) {
            return this._formatSpecifier.format(spec, value, { typeInfo, allowUnknownSpec: true });
        }

        if (includeContext) {
            const context = await this._debugTarget.findSymbolContextAtAddress(addr);
            if (context !== undefined) {
                return this._formatSpecifier.format(spec, context, { typeInfo, allowUnknownSpec: true });
            }
        }

        const name = await this._debugTarget.findSymbolNameAtAddress(addr);
        return this._formatSpecifier.format(spec, name ?? addr, { typeInfo, allowUnknownSpec: true });
    }

    /**
     * Convert various value types to numeric (number or bigint) for formatting.
     * Handles Uint8Array conversion using little-endian byte order.
     */
    private toNumeric(v: unknown): number | bigint {
        if (typeof v === 'number' || typeof v === 'bigint') {
            return v;
        }
        if (typeof v === 'boolean') {
            return v ? 1 : 0;
        }
        if (typeof v === 'string') {
            const n = Number(v);
            return Number.isFinite(n) ? n : NaN;
        }
        // Convert Uint8Array to number (little-endian)
        if (v instanceof Uint8Array) {
            if (v.length === 0) {
                return 0;
            }
            if (v.length <= 4) {
                let out = 0;
                for (const b of Array.from(v).reverse()) {
                    out = (out << 8) | (b & 0xff);
                }
                return out >>> 0;
            }
            if (v.length === 8) {
                let out = 0n;
                for (let i = 0; i < 8; i++) {
                    // eslint-disable-next-line security/detect-object-injection
                    out |= BigInt(v[i]) << BigInt(8 * i);
                }
                return out;
            }
        }
        return NaN;
    }

    /**
     * Read bytes from container's anchor+offset if available (for legacy SCVD without size attribute),
     * otherwise treat the value as a pointer and read from that address.
     * Used by %I and %J format specifiers for IP addresses.
     */
    private async readBytesFromAnchorOrPointer(container: RefContainer, value: number, byteCount: number): Promise<Uint8Array | undefined> {
        // Legacy compatibility: for members without size attribute, compute the full address
        // from the container's anchor base + offset to read the required bytes
        let addressToRead: number | undefined;

        if (container.anchor?.name && container.offsetBytes !== undefined) {
            const baseAddr = this._memHost.getElementTargetBase(container.anchor.name, container.index ?? 0);
            if (baseAddr !== undefined) {
                addressToRead = baseAddr + container.offsetBytes;
            }
        }

        if (addressToRead !== undefined && Number.isFinite(addressToRead)) {
            const buf = await this.readBytesFromPointer(addressToRead, byteCount);
            if (buf) {
                return buf;
            }
        }

        // Compatibility fallback: treat value as a pointer to read from
        return await this.readBytesFromPointer(value, byteCount);
    }

    /**
     * Ensure a byte array is null-terminated for string formatting.
     */
    private ensureNullTerminated(bytes: Uint8Array): Uint8Array {
        if (bytes.length === 0 || bytes[bytes.length - 1] === 0) {
            return bytes;
        }
        const next = new Uint8Array(bytes.length + 1);
        next.set(bytes, 0);
        next[bytes.length] = 0;
        return next;
    }

    private makePrintfCacheKey(spec: string, value: number | bigint, typeInfo: FormatTypeInfo, suffix?: string): string {
        const bits = typeInfo.bits ?? 0;
        const kind = typeInfo.kind ?? 'unknown';
        const extra = suffix ? `:${suffix}` : '';
        return `${spec}:${kind}:${bits}:${value.toString()}${extra}`;
    }

    private storePrintfCache(spec: string, value: EvalValue, typeInfo: FormatTypeInfo, formatted: string): void {
        if (
            (spec === 'd' || spec === 'u' || spec === 'x') &&
            (typeof value === 'number' ? Number.isFinite(value) : typeof value === 'bigint')
        ) {
            const numericValue = value as number | bigint;
            const key = this.makePrintfCacheKey(spec, numericValue, typeInfo);
            this._caches.setPrintf(key, formatted);
        }
    }

    private makePrintfTextCacheKey(spec: string, value: string): string {
        return `${spec}:text:${value}`;
    }

    private storePrintfTextCache(spec: string, value: string, formatted: string): void {
        if (spec === 't') {
            const key = this.makePrintfTextCacheKey(spec, value);
            this._caches.setPrintf(key, formatted);
        }
    }
}
