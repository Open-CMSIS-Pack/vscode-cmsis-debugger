# Pin rows and filter the Component Viewer tree

A DMA interrupt may report `En 1` only during a transfer. In **Component Viewer** and **Core Peripherals**, pin its row and filter **Vector Handlers** for `En 1`. The pinned IRQ stays alongside the enabled interrupts as values change. Open any result to inspect its full details. Related to [#1414](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/1414).

## Build a filter from a row

Right-click an IRQ and choose **Filter Suggestions…**. The picker lists **Selected Row Values** first, with entries such as `Act 0` and `En 1` from the clicked row. **Children** follows with suggestions such as `Enable = 1`, even when the IRQ is collapsed. Each group is sorted alphabetically. Empty groups are omitted and repeated suggestions appear once. The preview keeps all selected-row values and shows up to 15 distinct child suggestions. For larger branches, choose **Search all child suggestions…** to find values from any child, including later IRQs.

The tree keeps updating while the context menu or picker is open. If you right-click `DMA` at `En 1` and it changes to `En 0`, both the preview and the full picker still offer `En 1` from the moment you clicked. Selecting a suggestion opens the editor. Confirming the edit applies the filter to the live tree.

![Filter Suggestions on the Non-maskable Interrupt row](context-menu.png)
![NMI suggestions grouped by selected row values and children](filter-suggestions.png)

| Pick | Edit and apply |
| --- | --- |
| `En 1` | Opens **Text** with `En 1` ready to edit. **Enter** applies the edited string. |
| `Enable = 1` | Opens **Label and Value** with `Enable` prefilled. **Enter** advances to the editable value `1`. The second **Enter** applies the pair. |

## Edit or replace the active filter

**Filter Tree** starts a new text search with live preview. Reopening it loads the active filter in its own mode. Text matches a substring in a displayed label or value. A field filter matches the entire label and value on the same row. Both ignore case.

The field steps have fixed titles **Filter Tree — Label** (1/2) and **Filter Tree — Value** (2/2). **Back** returns to the label. The toggle tooltip names the destination mode. Clicking the toggle or **Back** puts the caret at the end of the destination input so typing can continue immediately.

![Text input with the mode toggle on the right](text-filter.png)
![Label input in the two-step field filter](field-filter.png)

With `Pending = 1` active, switch to **Text** and type `DMA`. The original filter stays active until **Enter** replaces it with `DMA`. Suggestions likewise remain drafts until confirmed. **Escape** restores the original filter and branch states, including after a live preview. **Clear Filter** or **Enter** on empty text clears the filter.

The expanded view shows the current expression beside its title in secondary text, for example `(Filter: Pend 1)` or `(Filter: Pending: 1)`. The caption follows the visible results and disappears when cleared.

## Inspect pinned and filtered IRQs

Pin any non-root row. Pins and expanded branches follow the same label path across refreshes, even if differently named siblings change order. If two siblings are both named `DMA`, their order in the source distinguishes them.

In the screenshot, **Hard Fault** is pinned, **DMA_STR0** is selected, and the dot on **Vector Handlers** marks a partially visible list.

![Core Peripherals with Hard Fault pinned, DMA_STR0 selected and Vector Handlers filtered](../tree-filter-state.png)

| Branch | Successive chevron clicks |
| --- | --- |
| Filtered IRQ list | Open filtered → Open all → Collapsed → Open filtered |
| Unfiltered list with pinned descendants | Open → Pins only → Collapsed → Open |
| Ordinary unfiltered branch | Open → Collapsed → Open |

**Open all** shows every immediate child of that branch. Opening a matching or pinned IRQ shows all its fields, including `Index` and `Priority`, while sibling IRQs stay filtered. This also applies when `Enable = 1` matches a child field or **Pins only** leads to the IRQ.

With pins cleared, the exact filter `DMA = En 1` shows only `DMA` even when `Timer` also reports `En 1`. **Expand All** opens branches within the current filter. **Clear Filter** restores the branches that were open before filtering.

The screenshots illustrate the interaction before the final field titles, toggle tooltips and filter caption were added.

## Switch or restart debug sessions

Switching back to an open debug session restores the view you left. Starting a new session for the same CMSIS target and processor restores the saved filter, pins, branch states, periodic-update setting, selection, column width and scroll position. **Component Viewer** and **Core Peripherals** each have their own settings in the project's `.cmsis/<solution>+<target-type>/component-view-state.json`. [GUI state per CMSIS target](../Implementation_1414.md#gui-state-per-cmsis-target)
