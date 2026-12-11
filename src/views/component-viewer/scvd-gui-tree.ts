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

import { ScvdGuiInterface } from './model/scvd-gui-interface';
import { perf } from './stats-config';

export class ScvdGuiTree implements ScvdGuiInterface {
    public info?: string;
    public isPinned?: boolean;
    private _parent: ScvdGuiTree | undefined;
    private _id: string | undefined;
    private _name: string | undefined;
    private _value: string | undefined;
    private _lineInfo: string | undefined;
    private _children: ScvdGuiTree[] = [];
    private _isPrint = false;
    private _sourceKey: string | undefined;
    private _idCursor: Map<string, number> = new Map<string, number>();

    constructor(parent: ScvdGuiTree | undefined) {
        this._parent = parent;
        if (parent) {
            parent.addChild(this);
        }
    }

    public createChild(key: string, idSegmentBase?: string): ScvdGuiTree {
        const perfStartTime = perf?.start() ?? 0;
        const segmentBase = idSegmentBase ?? key;
        const child = new ScvdGuiTree(this);
        child._sourceKey = segmentBase;
        const segment = this.nextIdSegment(segmentBase);
        child.setId(this.buildChildId(segment));
        perf?.end(perfStartTime, 'guiTreeMs', 'guiTreeCalls');
        return child;
    }

    private nextIdSegment(segmentBase: string): string {
        const nextIndex = this._idCursor.get(segmentBase) ?? 0;
        this._idCursor.set(segmentBase, nextIndex + 1);
        return nextIndex === 0 ? segmentBase : `${segmentBase}-${nextIndex}`;
    }

    private buildChildId(segment: string): string {
        return this._id ? `${this._id}/${segment}` : segment;
    }

    public get parent(): ScvdGuiTree | undefined {
        return this._parent;
    }

    public getGuiId(): string | undefined {
        return this._id;
    }

    public setId(value: string | undefined): void {
        this._id = value;
    }

    public get isPrint(): boolean {
        return this._isPrint;
    }
    public set isPrint(value: boolean) {
        this._isPrint = value;
    }

    private set name(value: string | undefined) {
        this._name = value;
    }
    public get name(): string | undefined {
        return this._name;
    }

    public get value(): string | undefined {
        return this._value;
    }

    public get children(): ScvdGuiTree[] {
        return this._children;
    }

    protected addChild(child: ScvdGuiTree): void {
        this._children.push(child);
    }

    public clear(): void {
        this._children = [];
        this._idCursor.clear();
    }

    /** Carry pins across a refresh by matching unique siblings within the same source branch. */
    public static restorePins(previous: ScvdGuiTree[], current: ScvdGuiTree[]): void {
        if (!previous.some(ScvdGuiTree.hasPinInBranch)) {
            return;
        }
        const indexByIdentity = (nodes: ScvdGuiTree[]): Map<string, ScvdGuiTree | undefined> => {
            const index = new Map<string, ScvdGuiTree | undefined>();
            for (const node of nodes) {
                const key = JSON.stringify([node._sourceKey, node.name]);
                index.set(key, index.has(key) ? undefined : node);
            }
            return index;
        };
        const currentByIdentity = indexByIdentity(current);
        for (const [key, previousNode] of indexByIdentity(previous)) {
            const currentNode = currentByIdentity.get(key);
            if (previousNode && currentNode) {
                if (previousNode.isPinned) {
                    currentNode.isPinned = true;
                }
                ScvdGuiTree.restorePins(previousNode.children, currentNode.children);
            }
        }
    }

    private static hasPinInBranch(node: ScvdGuiInterface): boolean {
        return node.isPinned === true || node.getGuiChildren().some(ScvdGuiTree.hasPinInBranch);
    }

    public detach(): void {
        if (!this._parent) {
            return;
        }
        const perfStartTime = perf?.start() ?? 0;
        this._parent._children = this._parent._children.filter(child => child !== this);
        this._parent = undefined;
        perf?.end(perfStartTime, 'guiTreeDetachMs', 'guiTreeDetachCalls');
    }

    public setGuiName(value: string | undefined) {
        this._name = value;
    }

    public setGuiValue(value: string | undefined) {
        this._value = value;
    }

    public setGuiLineInfo(value: string | undefined) {
        this._lineInfo = value;
    }

    // --------  ScvdGuiInterface methods --------
    public getGuiEntry(): { name: string | undefined; value: string | undefined } {
        return { name: this._name, value: this._value };
    }

    public getGuiChildren(): ScvdGuiInterface[] {
        return this.children;
    }

    public getGuiName(): string | undefined {
        return this.name;
    }

    public getGuiValue(): string | undefined {
        return this.value;
    }

    public getGuiConditionResult(): boolean {
        return true;
    }

    public getGuiLineInfo(): string | undefined {
        return this._lineInfo;
    }

    public hasGuiChildren(): boolean {
        return this._children.length > 0;
    }
    // --------  ScvdGuiInterface methods --------
}
