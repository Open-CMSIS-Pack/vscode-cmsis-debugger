/**
 * Copyright 2025-2026 Arm Limited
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

import * as path from 'path';
import * as yaml from 'yaml';
import {
    CbuildRunRootType,
    CbuildRunType,
    ProcessorType,
    TraceModeType
} from './cbuild-run-types';
import { FileReader, VscodeFileReader } from '../desktop/file-reader';
import { getCmsisPackRootPath, normalizeFsPath } from '../utils';
import { CBuildRunFileLocator } from './cbuild-run-file-locator';

const CMSIS_PACK_ROOT_ENVVAR = '${CMSIS_PACK_ROOT}';

export class CbuildRunReader {
    private cbuildRun: CbuildRunType | undefined;
    private cbuildRunDir: string | undefined;

    public constructor(
        private readonly reader: FileReader = new VscodeFileReader(),
        private readonly cbuildRunFileLocator: CBuildRunFileLocator = new CBuildRunFileLocator()
    ) {}

    public hasContents(): boolean {
        return !!this.cbuildRun;
    }

    /** Resolve the declared solution against this run's own directory. */
    public getSolutionFilePath(): string | undefined {
        const solution = this.cbuildRun?.solution;
        if (typeof solution !== 'string' || !/\.csolution\.ya?ml$/i.test(solution)) return undefined;
        if (path.isAbsolute(solution)) return path.normalize(solution);
        return this.cbuildRunDir && path.isAbsolute(this.cbuildRunDir)
            ? path.resolve(this.cbuildRunDir, solution) : undefined;
    }

    public getContents(): CbuildRunType | undefined {
        return this.cbuildRun;
    }

    public getTargetSet(): string | undefined {
        return this.cbuildRun?.['target-set'];
    }

    /**
     * Returns the processor that starts first and boots the system. When the
     * generated debugger metadata does not provide a start processor, the
     * first processor in system resources is used as the default.
     */
    public getStartPname(): string | undefined {
        return this.cbuildRun?.debugger?.['start-pname']
            ?? this.cbuildRun?.['system-resources']?.processors?.[0]?.pname;
    }

    public async parse(filePath: string): Promise<void> {
        const fileContents = await this.reader.readFileToString(filePath);
        const fileRoot = yaml.parse(fileContents) as CbuildRunRootType;
        this.cbuildRun = fileRoot ? fileRoot['cbuild-run'] : undefined;
        if (!this.cbuildRun) {
            throw new Error(`Invalid '*.cbuild-run.yml' file: ${filePath}`);
        }
        const dirName = path.dirname(filePath);
        const activeSolutionFolder = await this.cbuildRunFileLocator.getActiveSolutionFolder();
        // Only considers workspace if dirName is not absolute.
        this.cbuildRunDir = activeSolutionFolder ? path.resolve(activeSolutionFolder.fsPath, dirName) : dirName;
    }

    /** Returns unique ELF output paths, including missing files and AXF-named ELFs. */
    public getElfFilePaths(): string[] {
        const paths = new Map<string, string>();
        for (const output of this.cbuildRun?.output ?? []) {
            if (output.type !== 'elf' || !output.file) {
                continue;
            }
            const fileName = path.resolve(this.cbuildRunDir ?? '.', output.file);
            paths.set(normalizeFsPath(fileName) ?? fileName, fileName);
        }
        return [...paths.values()];
    }

    public getSvdFilePaths(cmsisPackRoot?: string, pname?: string): string[] {
        const svdFilePaths = this.getFilePathsByType('svd', cmsisPackRoot, pname);
        return svdFilePaths;
    }

    public getScvdFilePaths(cmsisPackRoot?: string, pname?: string): string[] {
        const scvdFilePaths = this.getFilePathsByType('scvd', cmsisPackRoot, pname);
        return scvdFilePaths;
    }

    private getFilePathsByType(type: 'svd' | 'scvd', cmsisPackRoot?: string, pname?: string): string[] {
        if (!this.cbuildRun) {
            return [];
        }
        // Get file descriptors
        const systemDescriptions = this.cbuildRun['system-descriptions'];
        const fileDescriptors = systemDescriptions?.filter(descriptor => descriptor.type === type) ?? [];
        if (fileDescriptors.length === 0) {
            return [];
        }
        // Replace potential ${CMSIS_PACK_ROOT} placeholder, treat empty string and undefined the same.
        const effectiveCmsisPackRoot = cmsisPackRoot || getCmsisPackRootPath();
        // Map to copies, leave originals untouched, if file descriptors do not have a pname, always include it
        const filteredDescriptors = pname ? fileDescriptors.filter(descriptor => {
            if (!descriptor.pname) {
                return true;
            }
            return descriptor.pname === pname;
        }): fileDescriptors;
        // Get file paths, they might be relative paths
        const filePaths = filteredDescriptors.map(descriptor => `${effectiveCmsisPackRoot
            ? descriptor.file.replaceAll(CMSIS_PACK_ROOT_ENVVAR, effectiveCmsisPackRoot)
            : descriptor.file}`);
        // resolve relative paths to cbuild run file location
        const resolvedRelativeFilePaths = filePaths.map(filePath => {
            if (path.isAbsolute(filePath) || !this.cbuildRunDir) {
                return filePath;
            }
            return path.join(this.cbuildRunDir, filePath);
        });
        const resolvedFilePaths = resolvedRelativeFilePaths.map(filePath => path.resolve(filePath));
        return resolvedFilePaths;
    }

    public getPnames(): string[] {
        if (!this.cbuildRun) {
            return [];
        }
        const processors = this.cbuildRun['debug-topology']?.processors;
        const pnameProcessors = processors?.filter(p => p.pname);
        if (!pnameProcessors?.length) {
            return [];
        }
        return pnameProcessors.map(p => p.pname!);
    }

    /**
     * Returns processor metadata from system-resources.processors. Consumers
     * that only need the generated core names can use this helper instead of
     * reaching through getContents() and duplicating the cbuild-run shape.
     */
    public getProcessors(): ProcessorType[] {
        return this.cbuildRun?.['system-resources']?.processors ?? [];
    }

    /**
     * Returns the validated mode from the first known debugger.trace[] entry.
     * Unsupported values, unknown entry types, and the legacy string trace shape are ignored.
     */
    public getTraceMode(): TraceModeType | undefined {
        const trace = this.cbuildRun?.debugger?.trace;
        if (!trace || typeof trace === 'string') {
            return undefined;
        }

        for (const traceEntry of trace) {
            if (!('swo-uart' in traceEntry) && !('trace-buffer' in traceEntry)) {
                continue;
            }
            const mode = traceEntry.mode ?? 'off';
            if (mode === 'off' || mode === 'server' || mode === 'file') {
                return mode;
            }
        }

        return undefined;
    }

    public getTargetType(): string | undefined {
        return this.cbuildRun?.['target-type'];
    }
}
