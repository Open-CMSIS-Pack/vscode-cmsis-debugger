# Component Viewer filters and pinned IRQs

Component Viewer and Core Peripherals share the same filter and pin behavior. In **Vector Handlers**, pin a DMA interrupt and filter for `En 1`. The list shows enabled interrupts and keeps the pinned IRQ visible even when firmware reports `En 0`. Open the IRQ to inspect its fields while the surrounding list stays filtered. [Illustrated filter proposal](filter-proposal/README.md) · [Issue #1414](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/1414) · [Earlier NVIC changes](Impement_1374.md) · [NVIC row definition](../../configs/core-peripherals/Nested_Vectored_Interrupt_Controller.scvd)

## Building a filter from a row

Right-click a row that has a value or children and choose **Filter Suggestions…**. The native Quick Pick reads the clicked row and its children from the model, including collapsed items. It sorts each of the following groups alphabetically and displays them in this order. [Row context](../../src/webviews/tree-table/src/tree-table.tsx) · [Menu registration](../../package.json)

| Group | Source | Example for Non-maskable Interrupt (NMI) |
| --- | --- | --- |
| **Selected Row Values** | Text from the clicked row's value. A comma-separated status summary contributes one suggestion per entry. | `Act 0`, `En 1`, `Pend 0`, `Prio -2` |
| **Children** | Status entries from a direct child's summary, exact label/value pairs from direct leaves, and the immediate detail fields of a child. | `Active = 0`, `Enable = 1`, `Index = 2`, `Pending = 0`, `Priority = -2` |

A summary splits only when every entry consists of a short status name followed by a number or a Boolean state. A value such as `Waiting, retry later` stays intact. The picker omits empty groups and deduplicates suggestions of the same kind case-insensitively. A text suggestion found in both groups appears under **Selected Row Values**. [Suggestion builder](../../src/views/component-viewer/component-viewer-filter.ts)

The initial picker includes every **Selected Row Values** entry and up to 15 distinct **Children** suggestions. It reads the first 15 children in model order and up to 15 immediate detail rows per child, then deduplicates, sorts and limits the resulting suggestions. When a limit is exceeded, **Search all child suggestions…** opens the full searchable list from the same row. This action stays available while typing in the preview. Choosing it keeps the current filter active.

## Editing and applying the filter

Each view has one active filter. The toolbar's **Filter Tree** action reopens it in its own mode. Choosing a context-menu suggestion opens the same input with the suggestion as an editable draft. [Filter dialog and commands](../../src/views/component-viewer/component-viewer-base.ts)

| Entry point | What appears | What changes the tree |
| --- | --- | --- |
| **Filter Tree** with no filter or an active text filter | **Text** with an empty input or the current string. | Typing previews the substring search live. **Enter** confirms it. |
| **Filter Tree** with an exact field filter | **Label and Value**, first with the current label, then with the current value. | **Enter** advances from label to value. **Enter** in the value step applies the pair. |
| Pick a text suggestion such as `En 1` | **Text** with the whole suggestion ready to edit. | The current results stay visible until **Enter** applies the edited text. |
| Pick a field suggestion such as `Enable = 1` | **Label and Value** with `Enable` in the label step and `1` in the value step. | Both parts are editable. The current results stay visible until **Enter** in the value step. |

- **Switching modes.** The toggle tooltip reads **Switch to Label and Value Filter** in Text mode and **Switch to Text Filter** in either field step. Both modes retain their drafts while the dialog is open. The field steps have fixed titles **Filter Tree — Label** (1/2) and **Filter Tree — Value** (2/2). Only the editable contents form the query. **Back** returns to the label. Clicking either **Back** or the toggle places the caret at the end of the destination input for immediate typing.
- **Replacing a filter.** With `Pending = 1` active, switch to **Text** and type `DMA`. The field filter stays active throughout the edit. **Enter** replaces it with the single text filter `DMA`. Confirming an empty text input or invoking **Clear Filter** removes the filter.
- **Cancelling.** **Escape** discards the draft and restores the original expression and branch states. This also restores manually collapsed branches and **Open all** overrides after a live text preview.
- **Matching.** Both modes ignore case. Text searches for a contiguous substring in a single displayed label or value. A field filter matches the entire label and value on the same row. The label is required. An empty value matches an empty displayed value. Passing the two strings separately preserves spaces and literal equals signs, as in the value `Mode = A`. [Matching rules](../../src/views/component-viewer/component-viewer-filter.ts)

The expanded view shows the query alongside its title using VS Code's secondary text style. Examples are `(Filter: Pend 1)` for text and `(Filter: Pending: 1)` for a field. The caption follows the visible results during preview, reverts on **Escape** and disappears when the filter is cleared. [View caption](../../src/views/component-viewer/component-viewer-webview-provider.ts)

## Pins and branch visibility

Every non-root row has a **Pin** or **Unpin** action at the end of its value cell. The action appears on hover or keyboard focus and stays visible while pinned. Root rows keep their lock action. Applying a filter opens paths to matches and pins. Clearing it restores the expansion state from before filtering. [Row actions](../../src/webviews/tree-table/src/tree-row.tsx) · [Branch state](../../src/views/component-viewer/component-viewer-tree-view.ts)

![Core Peripherals with Hard Fault pinned, DMA_STR0 selected and Vector Handlers showing a filtered list](tree-filter-state.png)

The pin on **Hard Fault** keeps it in the results as its live values change. The highlight on **DMA_STR0** marks the selected row. A dot on a downward chevron marks a partial view. A plain downward chevron marks an open branch, and a right-facing chevron marks a closed branch.

| Branch | Successive chevron states |
| --- | --- |
| No filter, no pins below | Open → Closed → Open |
| No filter, pins below | Open → Pins only → Closed → Open |
| Filter active, branch leading to matches or pins | Open filtered → Open all → Closed → Open filtered |
| Matching or pinned IRQ, IRQ with a matching exact field, or branch with no matches or pins below it during filtering | Open all → Closed → Open all |

The three-state cycle lets users inspect a filtered branch in place. One click on the dotted chevron of filtered **Vector Handlers** shows every IRQ directly below it. The next click closes the list, and the third restores the filtered list with its child expansion states. **Pins only** shows paths to pinned descendants. Removing the last pin below a **Pins only** branch returns it to **Open**.

Opening an individual result shows all its immediate fields, including `Index`, `Enable`, `Pending`, `Active` and `Priority`. This applies to a direct text match, an IRQ that owns a matching field, and a pinned IRQ reached through **Pins only**. Sibling IRQs continue to follow the parent list's visibility setting.

## Refresh and session lifetime

When SCVD refresh replaces child objects, a pin transfers along the branch if its source statement and displayed label uniquely identify the same sibling at each level. Reordering or changing live values preserves that identity. A missing or ambiguous replacement drops the pin. The webview also ignores a pin click targeting a row object replaced since it was rendered. [Pin restoration](../../src/views/component-viewer/scvd-gui-tree.ts) · [Webview message handling](../../src/views/component-viewer/component-viewer-webview-provider.ts)

Pins, manual expansion states and exact field filters are session-local. The workspace stores the last text filter per viewer and debug configuration. Starting another session with that configuration reapplies the stored text. [Workspace state](../../src/views/dynamic-view-states.ts)

## UX review and verification

The row context menu scopes suggestions to the clicked item. The native picker supplies group headings, and the input title identifies the current step while keeping the entered text editable. Arrow-key navigation **between tree rows** is deferred. [VS Code context menus](https://code.visualstudio.com/api/ux-guidelines/context-menus) · [VS Code Quick Picks](https://code.visualstudio.com/api/ux-guidelines/quick-picks) · [Component Viewer TODO](TODO.md)

- Tests cover group order, deduplication, literal values, both prefilled modes, reopening the active filter, replacing a field with text on **Enter**, and restoring the original state on **Escape**. [Suggestion and matching tests](../../src/views/component-viewer/test/unit/component-viewer-filter.test.ts) · [Dialog tests](../../src/views/component-viewer/test/unit/component-viewer-base.test.ts)
- Tree and webview tests cover chevron cycles, full IRQ details, pin visibility, the caption and state restoration. Refresh tests cover reordered, missing and ambiguous rows. [Tree tests](../../src/views/component-viewer/test/unit/component-viewer-tree-view.test.ts) · [Webview tests](../../src/views/component-viewer/test/unit/component-viewer-webview-provider.test.ts) · [Pin restoration tests](../../src/views/component-viewer/test/unit/gui/scvd-gui-tree.test.ts)
- A VS Code Extension Development Host check verified real mouse clicks on the toggle in both directions and on **Back**, followed by typing into the focused input. For local extension-host debugging, setting `debug.javascript.enableNetworkView` to `false` in the workspace works around the Node network inspector crash.
