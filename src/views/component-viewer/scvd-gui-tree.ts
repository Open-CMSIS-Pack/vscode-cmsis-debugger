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

import { createHash } from 'node:crypto';
import { ScvdGuiInterface } from './model/scvd-gui-interface';
import { perf } from './stats-config';

/** One registry per SCVD instance, retained across model revisions. */
export class ScvdRowIdentity {
    private readonly firstPathByHash = new Map<string, string>();

    constructor(private readonly hash = (path: string): string => createHash('sha256').update(path).digest('hex')) {}

    public assign(roots: ScvdGuiTree[], file: string): void {
        const visit = (nodes: ScvdGuiTree[], parentPath: string, root?: ScvdGuiTree): void => {
            const counts = new Map<string, number>();
            for (const node of nodes) {
                const label = node.getGuiName() ?? '';
                const occurrence = counts.get(label) ?? 0;
                counts.set(label, occurrence + 1);
                const path = parentPath + '/' + JSON.stringify([label, occurrence]);
                node.stateKey = JSON.stringify([file, path]);
                if (root) {
                    const digest = this.hash(path);
                    const first = this.firstPathByHash.get(digest);
                    if (first === undefined) {
                        this.firstPathByHash.set(digest, path);
                    }
                    const key = first === undefined || first === path ? digest : digest + ':' + path;
                    node.setId(root.getGuiId() + '/' + key);
                }
                visit(node.children, path, root ?? node);
            }
        };
        visit(roots, '');
    }
}

export class ScvdGuiTree implements ScvdGuiInterface {
    public info?: string;
    public isPinned?: boolean;
    private _id: string | undefined;
    private _name: string | undefined;
    private _value: string | undefined;
    public readonly children: ScvdGuiTree[] = [];
    public stateKey?: string;
    private readonly rootOccurrences?: Map<string, number>;

    constructor(parent: ScvdGuiTree | undefined) {
        if (parent) {
            parent.children.push(this);
        } else {
            this.rootOccurrences = new Map();
        }
    }

    public createChild(rootIdSegment?: string): ScvdGuiTree {
        const perfStartTime = perf?.start() ?? 0;
        const child = new ScvdGuiTree(this);
        if (this.rootOccurrences && rootIdSegment !== undefined) {
            const occurrence = this.rootOccurrences.get(rootIdSegment) ?? 0;
            this.rootOccurrences.set(rootIdSegment, occurrence + 1);
            const segment = occurrence ? `${rootIdSegment}-${occurrence}` : rootIdSegment;
            child.setId(this._id ? `${this._id}/${segment}` : segment);
        }
        perf?.end(perfStartTime, 'guiTreeMs', 'guiTreeCalls');
        return child;
    }

    public get isInstanceRoot(): boolean {
        return this.rootOccurrences !== undefined;
    }

    public getGuiId(): string | undefined {
        return this._id;
    }

    public setId(value: string | undefined): void {
        this._id = value;
    }

    public removeChild(child: ScvdGuiTree): void {
        const perfStartTime = perf?.start() ?? 0;
        const index = this.children.lastIndexOf(child);
        if (index >= 0) this.children.splice(index, 1);
        perf?.end(perfStartTime, 'guiTreeDetachMs', 'guiTreeDetachCalls');
    }

    public setGuiName(value: string | undefined) {
        this._name = value;
    }

    public setGuiValue(value: string | undefined) {
        this._value = value;
    }

    public getGuiChildren(): ScvdGuiInterface[] {
        return this.children;
    }

    public getGuiName(): string | undefined {
        return this._name;
    }

    public getGuiValue(): string | undefined {
        return this._value;
    }

    public hasGuiChildren(): boolean {
        return this.children.length > 0;
    }
}
