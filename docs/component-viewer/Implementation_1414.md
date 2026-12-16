# Component Viewer filters and pinned IRQs

Component Viewer and Core Peripherals share the same filter and pin behavior. In **Vector Handlers**, pin a DMA interrupt and filter for `En 1`. The list shows enabled interrupts and keeps the pinned IRQ visible even when firmware reports `En 0`. Open the IRQ to inspect its fields while the surrounding list stays filtered. [Illustrated filter proposal](filter-proposal/README.md) · [Issue #1414](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/1414) · [Earlier NVIC changes](Impement_1374.md) · [NVIC row definition](../../configs/core-peripherals/Nested_Vectored_Interrupt_Controller.scvd)

Component Viewer and Core Peripherals now use numbered label paths for item IDs, retain the clicked model revision for filter suggestions and store confirmed GUI changes per CMSIS target and processor. [Acceptance cases](#acceptance-cases-for-implementation)

The review of `8d44590` against `origin/main` classified exact-filter sibling visibility (1), session state (2), context-menu refresh (3) and expansion after reordering (5) as P2. Filtered **Expand All** (4) and the multiple-output lock display (6) were P3.

## Building a filter from a row

Right-click a row that has a value or children and choose **Filter Suggestions…**. The native Quick Pick reads the clicked row and its children from the model, including collapsed items. It sorts each of the following groups alphabetically and displays them in this order. [Row context](../../src/webviews/tree-table/src/tree-table.tsx) · [Menu registration](../../package.json)

| Group | Source | Example for Non-maskable Interrupt (NMI) |
| --- | --- | --- |
| **Selected Row Values** | Text from the clicked row's value. A comma-separated status summary contributes one suggestion per entry. | `Act 0`, `En 1`, `Pend 0`, `Prio -2` |
| **Children** | Status entries from a direct child's summary, exact label/value pairs from direct leaves, and the immediate detail fields of a child. | `Active = 0`, `Enable = 1`, `Index = 2`, `Pending = 0`, `Priority = -2` |

A summary splits only when every entry consists of a short status name followed by a number or a Boolean state. A value such as `Waiting, retry later` stays intact. The picker omits empty groups and deduplicates suggestions of the same kind case-insensitively. A text suggestion found in both groups appears under **Selected Row Values**. [Suggestion builder](../../src/views/component-viewer/component-viewer-filter.ts)

The initial picker includes every **Selected Row Values** entry and up to 15 distinct **Children** suggestions. It reads the first 15 children in model order and up to 15 immediate detail rows per child, then deduplicates, sorts and limits the resulting suggestions. When a limit is exceeded, **Search all child suggestions…** opens the full searchable list from the same row. This action stays available while typing in the preview. Choosing it keeps the current filter active.

### Context menu during refresh

Tree updates continue while the native context menu and Quick Pick are open.

1. Publish the model revision with the rendered rows. On right-click, associate that menu invocation with the originating viewer, session, revision and [row ID](#row-identity-on-refresh) from the clicked render. Pass an invocation identifier in the VS Code row context so a delayed command can only consume its own snapshot. Resolve that exact model row even if a newer revision has already reached the host. A missing or expired context cancels the command. [Webview context-menu handler](../../src/webviews/tree-table/src/tree-table.tsx) · [Filter command](../../src/views/component-viewer/component-viewer-base.ts)
2. Keep at most one pending menu context per viewer. A reference to the rendered subtree suffices while its labels, values and children remain immutable. Published nodes link only to their children so a retained row keeps just its own subtree alive. If the model reuses mutable nodes, capture those fields for the selected row, its children and their immediate details. Compute the preview and full list on demand from the same captured data, including collapsed children. For example, both lists still offer `En 1` when the live row has advanced to `En 0`.
3. Replace an earlier pending context on the next right-click. Release it on expiry, session switch or view disposal. Once opened, the picker owns its snapshot until selection or dismissal. Recheck the originating session before applying a choice. Escape, focus loss and clicks elsewhere require no refresh or resume action.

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

With an exact filter, a matching leaf field exposes the owning row's details. A matching branch exposes its own children when opened. For example, when both `DMA` and `Timer` report `En 1`, the exact pair `DMA = En 1` shows only `DMA` in the filtered list with no pins. Preserve this locally corrected behavior during the ID change.

**Expand All under a filter.** Keep the parent list filtered when **Expand All** records open branches. When **Show all children** subsequently reveals a branch marked open that has no matches or pins below it, render its immediate children in **Open all**. For example, revealing `Timer` after filtering for `DMA` shows its open chevron and its `Enable` child together. Derive both from the same branch visibility decision.

## Row identity on refresh

Keep the existing runtime IDs of the internal SCVD instance root and of every top-level row returned by `getGuiTree()`. For example, the visible `<out>` root retains its full ID `<session>/<file>/L192:StatementOut`. Multiple top-level rows from the same SCVD instance retain distinct IDs. [Instance root and visible roots](../../src/views/component-viewer/component-viewer-instance.ts) · [Top-level output](../../configs/core-peripherals/Nested_Vectored_Interrupt_Controller.scvd)

Every node below a visible root uses `<visible root's existing ID>/<ID of numbered label path below that root>`. Build the path top-down across all descendant node kinds. Once the labels and surviving siblings are known, extend each parent's already computed path with the exact displayed label and its zero-based occurrence among equally named siblings in source order. Count siblings in the completed model before GUI filtering. Rows discarded during SCVD evaluation do not consume an occurrence. Preserve case, whitespace and literal separators. A missing display label uses the same empty string as the webview. Keep label and occurrence separate so the second `DMA` (`["DMA", 1]`) and a literal `DMA_1` (`["DMA_1", 0]`) have distinct keys. Store the resulting ID on the node. Apply this rule using only the tree's labels, ancestry and occurrence numbers, independently of target-specific fields such as the NVIC vector index.

Use a deterministic hash of the unambiguously encoded segments for fast lookup. Compare the full keys when hashes match. In a true hash collision, both paths need distinct runtime ID strings before they enter the provider index or reach the webview. Their mapping must survive a different traversal order on refresh. The full numbered paths also distinguish their saved state.

Reordering differently named siblings or changing their values preserves their IDs. For equally named siblings, source order defines identity. The first `DMA` has occurrence zero, the next has occurrence one, and so on. Restore pins and branch state by the full numbered path, including when an ancestor has equally named siblings. If a numbered path is absent, skip its state. A change to a label or parent changes the path.

Before the migration, each descendant used its physical SCVD line, statement type and occurrence under its parent. A loop could emit both `DMA` and `Timer` from one statement. Removing `DMA` gave `Timer` its former ID and expansion state. Source-based numbering still supplies the visible output roots' IDs. [Statement ID segment](../../src/views/component-viewer/statement-engine/statement-base.ts) · [Row ID allocation](../../src/views/component-viewer/scvd-gui-tree.ts) · [Pin restoration](../../src/views/component-viewer/component-viewer-tree-view.ts)

### Using the node ID for pins and expansion

Reuse the existing branch-state provider shared by Component Viewer and Core Peripherals. Keep the root runtime IDs and use the new item IDs consistently in its row and parent indexes, state sets, webview rows and commands. The webview continues to use the same string for its React key, selection, chevron and context-menu lookup. Preserve the pin button's rendered-object token alongside that ID. A click on a replaced pin target is ignored. A delayed chevron click applies only if the numbered path still exists in the originating viewer and session. [Tree provider](../../src/views/component-viewer/component-viewer-tree-view.ts) · [Webview actions](../../src/views/component-viewer/component-viewer-webview-provider.ts)

| State | Use of the node ID |
| --- | --- |
| Pins | Pin and unpin by ID. On refresh, mark the replacement node with the same numbered path. This replaces the separate source-statement matcher. |
| Manual branch state | Track open and closed branches, **Pins only**, and the results of **Expand All** and **Collapse All** by ID. Recompute visibility derived from matches and pinned descendants against the refreshed tree. |
| Filter overrides and snapshots | Use the same ID for branches manually closed or set to **Open all** while filtering. Restore the pre-filter branch state on **Clear Filter** and the dialog's initial filter and branch overrides on **Escape**. Preserve the session's filter-wide auto-expansion setting after **Collapse All**. |

At refresh, finish SCVD evaluation and pruning, finalize the item IDs, build the indexes, restore pins and branch state, then compute visibility. Publish the rows and their model revision together after checking that the session still owns the view. A command must see a complete revision. Rendering cached roots on session switch follows the same identity and lock rules. [Refresh and cached roots](../../src/views/component-viewer/component-viewer-base.ts)

The visible root's prefix identifies the owning session, SCVD instance and output branch. Keep the existing instance-prefix check for the lock and session-prefix cleanup on stop. Release only the stopped session's entries from the expanded, pre-filter, **Pins only**, manually closed and **Open all** sets. [Webview protocol](../../src/webviews/tree-table/src/types.ts) · [Session cleanup](../../src/views/component-viewer/component-viewer-tree-view.ts)

**Multiple output roots.** The last visible output of each instance carries the lock. Rendering, toggling and resetting the instance update that root, including the first render after switching sessions. Pins and branch state still belong to individual rows. [Instance lock handler](../../src/views/component-viewer/component-viewer-base.ts)

The webview reports the selected row’s saved-state key to its session. On upgrade, a legacy selection that cannot be mapped to a current row leaves the selection empty. Preserve column width and scroll position when discarding a legacy ID. [Webview state](../../src/webviews/tree-table/src/tree-table.tsx)

## GUI state per CMSIS target

A new debug session starts with the last saved view for its target and processor. Returning to an open session restores exactly the view the user left in that session. Existing project settings supply the initial text filter and periodic-update preference when a target entry is missing. [Session handling](../../src/views/component-viewer/component-viewer-base.ts) · [Existing workspace state](../../src/views/dynamic-view-states.ts)

### Target identity and storage

Use the solution and `target-type` associated with the session's own `cbuild-run`. In `App.Debug+Board` and `App.Release+Board`, the target is `Board`. Both build types and all target sets for that target share one file within the solution. Changing the launch configuration name also preserves this association. [CMSIS context names](https://open-cmsis-pack.github.io/cmsis-toolbox/YML-Input-Format/#context-name-conventions) · [CMSIS run and debug information](https://open-cmsis-pack.github.io/cmsis-toolbox/YML-CBuild-Format/#run-and-debug-management)

Store one versioned JSON file at `.cmsis/<solution>+<target-type>/component-view-state.json` relative to the directory containing the session's `*.csolution.yml`. For example, `Blinky.csolution.yml` and target `Board` use `.cmsis/Blinky+Board/component-view-state.json`. Derive the target directory from the declared solution and target names even for a custom run filename. The debugger already uses the solution's `.cmsis` directory for target-specific trace configuration and some targets also provide a `.dbgconf` file there. Each solution directory owns its files, including in a multi-root workspace. [Trace configuration files](../../README.md#save-the-trace-configuration) · [Trace file resolver](../../src/cbuild-run/cbuild-run-file-locator.ts)

Within the file, keep separate entries for **Component Viewer** and **Core Peripherals**, and for each CMSIS processor name (`pname`). Resolve the session's processor against the processors declared in its run metadata. A single unnamed processor uses one default entry. All GUI-state writes, including temporary files for a save, stay inside the owning solution directory. If target or processor identity is ambiguous, two targets map to the same directory on the host filesystem, or the project file cannot be written safely, keep changes in memory for that session. [Multicore example](../../test-data/multi-core.cbuild-run.yml)

### What to restore

- Save the last confirmed filter (text, exact label/value, or cleared), periodic updates, pins, manual branch states and their filtered overrides. Keep the pre-filter expansion state so **Clear Filter** restores the original branches after a restart. The webview reports column width, selected row and scroll position to the same session state. The project file is the sole persistent store for these values. Restore them once the rows are available.
- Identify each saved row by its SCVD file and full numbered label path starting at the visible root. Number equally named visible roots within that file. For example, the second `DMA` in the first `Vector Handlers` under the first `NVIC` output has the saved path `[["NVIC",0],["Vector Handlers",0],["DMA",1]]`. Resolve the file and path in the fresh model to obtain its current runtime ID. Skip each missing path individually. A fresh session starts with live target readings and unlocked instances. [Row identity on refresh](#row-identity-on-refresh)
- Seed a missing target entry from the existing configuration's text filter and periodic-update setting when those settings belong to the project. An explicitly cleared filter is a saved choice. **Reset View State** clears that viewer's live state and its saved entries in the workspace's projects, including project-local legacy entries. **Reset All Dynamic View States** covers both viewers. Pending writes from before a reset must preserve the reset.

### Session switching and concurrent updates

Keep a live copy for each VS Code debug session ID and viewer. Load the target entry once when initializing that copy. On a session switch, cancel any unconfirmed filter edit in the outgoing session as **Escape** would. Rebind the view to the incoming session's copy. After asynchronous loads or refreshes, verify that the view still belongs to the intended session before rendering. Capture each change's session and storage destination when the user makes it, including webview selection and scroll events.

Merge confirmed user changes into the appropriate target entry in order. When two sessions use the same processor and viewer, the latest explicit edit to a property supplies the default for the next start. Save a confirmed filter and its associated branch overrides together. A branch edit in a session using an older query applies only while the saved query still matches that session. Switching, refreshing or stopping a session must never write an older snapshot over that edit. Coordinate the read, merge and write for each destination file across VS Code windows as well as within a window. Writes to separate entries must preserve each other and leave a complete file if interrupted.

## Acceptance cases for implementation

Run the ID and refresh cases through SCVD evaluation, the provider and webview command dispatch. Use controlled refreshes between render, user input and command handling. Exercise both viewers through their shared provider.

### Row identity, pins and compatibility

| Action | Required result |
| --- | --- |
| Have one SCVD statement emit `DMA` and `Timer`. Pin and expand `DMA`, reverse the order, then omit `DMA` on the next refresh. | After reordering, only `DMA` remains pinned and open. After removal, `Timer` retains its own ID, pin and branch state. |
| Pin and expand the second of two `DMA` siblings, refresh, then restart with both in the same source order. | The second `DMA` remains pinned and open. The first retains its own state. |
| Give each `DMA` an `Enable` child. Add a sibling literally named `DMA_1`, a label containing `/` and an earlier `DMA` pruned by SCVD evaluation. Apply and clear a GUI filter. | Each surviving path resolves to its own row throughout. The pruned entry consumes no number. Both `Enable` IDs include their respective parent's occurrence. |
| Force two different paths to return the same hash in a test. Refresh in reverse order, toggle each row and restore a saved pin. | The two webview ID strings remain distinct and each command and saved pin reaches its original path. |
| Display two output roots from one instance, each with a `DMA` child. Expand one child, refresh, then lock and unlock the instance. | The internal root and both output roots retain their exact legacy IDs. Only the chosen child stays open. The clicked lock icon shows each change immediately and after a cached render. |
| Deliver a pin click from a replaced node, then click the current row. Reopen a webview with an unmappable legacy item selection. | The stale pin click has no effect and the current click toggles the pin. The webview starts with an empty selection and retains column width and scroll position. |

### Filter visibility and context menu

| Action | Required result |
| --- | --- |
| Give `DMA` and `Timer` the value `En 1`, clear pins, then apply the exact pair `DMA = En 1`. | Only `DMA` appears in the filtered list. Opening it shows its details. |
| Filter for `DMA`, choose **Expand All**, then **Show all children** on its parent. | `Timer` stays hidden until the parent shows all children. It then appears open with `Enable` visible. |
| Open `DMA` before filtering, then manually close it under a matching filter. Preview another query, reorder `DMA` and `Timer`, press **Escape**, then **Clear Filter**. | **Escape** restores the manual close on `DMA`. **Clear Filter** restores the original open `DMA`. Neither operation moves the state to `Timer`. |
| Set one of two sibling branches to **Pins only** and reorder them on refresh. Repeat with **Open all** on one branch under an active filter. | Each override stays on the chosen branch. Removing its last pin returns **Pins only** to **Open**. |
| Right-click `DMA` at `En 1`. Refresh to `En 0` before the command arrives, then open **Search all child suggestions…** on a branch exceeding the preview limit. | Both picker stages use the clicked revision, including values from collapsed or later children. The live tree shows `En 0` throughout. |
| Dismiss the menu with Escape, focus loss or a click elsewhere. Replace it with another right-click, switch sessions or close the view before a delayed command arrives. | Updates continue without a resume action. A stale command cannot open a picker for the newer menu or apply a filter to another session. Pending references are released on replacement, expiry or disposal. |

### Session and target state

| Action | Required result |
| --- | --- |
| Expand **Vector Handlers** on Core1, set `Enable = 1` on Core0, then switch Core1 → Core0. | Core1 retains the open branch. Core0 retains its field filter. A late refresh from either core cannot change the displayed session. |
| Stop both cores and relaunch the same target with a different build type or launch name. | Each viewer restores its own processor entry. Switching to another target or an equally named solution opens its own state. |
| Use two sessions on the same target and processor. Change a filter in A, then stop B while B still has an older filter. | The next session opens A's confirmed filter. Stopping B removes only B's live row state. Other saved fields and viewer entries survive. |
| In two VS Code windows, change different processor or viewer entries in the same target file concurrently. | Reopening the target restores both edits from a complete JSON file. |
| Pin an IRQ, filter the list, restart with differently named IRQs reordered, then clear the filter. | The pin follows the IRQ and clearing restores pre-filter branches. Missing numbered paths are skipped. |
| Start from legacy settings, clear the filter, restart, then reset the viewer while a save is pending. | The legacy text seeds the first start only. The cleared filter survives restart. Reset removes the viewer's saved state and an older write cannot recreate it. |
| Open two projects with the same solution and target names. Make one project's `.cmsis` directory read-only and change its filter. | Switching back to that session restores its filter from memory. The other project keeps its own state. The failed save creates no file outside the owning project. |

## UX review and verification

The existing branch-state provider tracked expansion per live session before the shared webview was introduced. It also handled manual expansion under an active filter. The ID migration builds on that provider for both viewers. [Session expansion history (#857)](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/pull/857) · [Filtered branches (#937)](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/pull/937) · [Webview migration (#926)](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/pull/926)

The row context menu scopes suggestions to the clicked item. The native picker supplies group headings, and the input title identifies the current step while keeping the entered text editable. Arrow-key navigation **between tree rows** is deferred. [VS Code context menus](https://code.visualstudio.com/api/ux-guidelines/context-menus) · [VS Code Quick Picks](https://code.visualstudio.com/api/ux-guidelines/quick-picks) · [Component Viewer TODO](TODO.md)

- Tests cover group order, deduplication, literal values, both prefilled modes, reopening the active filter, replacing a field with text on **Enter**, and restoring the original state on **Escape**. [Suggestion and matching tests](../../src/views/component-viewer/test/unit/component-viewer-filter.test.ts) · [Dialog tests](../../src/views/component-viewer/test/unit/component-viewer-base.test.ts)
- An integration test evaluates an SCVD loop with conditional prints and two outputs. It checks root compatibility, renumbering after pruning, pins, filtered expansion, Escape, restart and removal. A separate test forces hash collisions. [SCVD integration test](../../src/views/component-viewer/test/integration/row-identity.test.ts) · [Collision tests](../../src/views/component-viewer/test/unit/gui/scvd-gui-tree.test.ts)
- State-file tests exercise competing writers in independent Node processes, delayed edits after reset, read-only directories, symlink rejection and independent projects. Target resolution tests cover custom run filenames, build changes, named and unnamed processors, and ambiguous metadata. [File tests](../../src/views/component-viewer/test/unit/component-view-state-store.test.ts) · [Target tests](../../src/views/component-viewer/test/unit/component-view-state-target.test.ts)
- In an isolated VS Code Extension Development Host, the shared viewer displayed a synthetic `DMA` row with 20 collapsed children. Escape and a click outside the menu each dismissed it. After reopening the menu, the live row changed from `En 1` to `En 0`. The native preview retained `En 1`, and the full Quick Pick returned `Detail19 = 1` from the clicked revision. Unit tests cover pending-menu expiry, session changes and disposal. [Webview tests](../../src/views/component-viewer/test/unit/component-viewer-webview-provider.test.ts)
- In the filter-suggestion model check with 256 IRQs and five detail fields per IRQ, the preview read 91 model values and the full search read 1,537.
- A VS Code Extension Development Host check verified real mouse clicks on the toggle in both directions and on **Back**, followed by typing into the focused input. For local extension-host debugging, setting `debug.javascript.enableNetworkView` to `false` in the workspace works around the Node network inspector crash.
