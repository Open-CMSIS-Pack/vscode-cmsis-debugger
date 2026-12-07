# Implementation plan for the NVIC view

**Estimate: M (2–5 person-days), with 3 person-days as the planning figure.**
The estimate includes implementation, regression tests and a debugger smoke test. Showing the raw priority byte in the IRQ row and addressing the reported filter case together are approximately S (1–2 person-days). The two hover requests and the interpretation of priority account for most of the uncertainty.

The feature request lists priority **High**. This assessment uses `main` at commit `d10c4a3` on 7 December 2026. [Issue #1374](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/1374)

## Comparison with the earlier NVIC change

The 11 November 2026 comment on #964 explicitly describes shortening the enable, pending and active indicators to E, P and A. PR #1358 opened on 12 November. Issue #1374 was filed on 22 November using the earlier labels. The PR merged on 4 December. Its entire NVIC change was to rename six enum labels, producing rows such as `E 1, P 0, A 0`. [Comment on #964](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/964#issuecomment-6800264694) · [Merged diff](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/pull/1358/files)

| Request in #1374 | Result after #1358 |
| --- | --- |
| Show enabled/disabled and only asserted pending/active states | Decision: retain all three indicators in E, P, A order with explicit zeroes and ones. The fixed positions make IRQ rows easy to compare down the list. |
| Show the configured ISR priority | Priority is available in the expanded details. Adding it to the summary and deciding how to present the priority remain open. |
| Filter for enabled IRQs | The label change left the text matcher in place. On the merged format, searching for `E 1` can match `E 0, P 1, A 0` because both tokens occur in the row. |
| Show the active filter on hover | The PR changed no filter controls. |
| Show raw register values on hover | The PR changed no register reads or tooltips. |

The original shared-filter issue names enabled and pending IRQs as its example. Its first iteration introduced text search. Open issue #1050 tracks further generic filtering and sorting. Use #1374's mixed-state IRQs as a concrete regression case for that shared work. [Original filter scope](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/864) · [Shared filter enhancements](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/1050)

## Changes and acceptance criteria

### 1. Add priority to the IRQ row

The NVIC description reads the enable, pending and active bits and populates a priority for each displayed interrupt. External IRQs use IPR bytes. Configurable system exceptions use SHPR bytes. The collapsed row currently shows values such as `E 1, P 0, A 0`. The expanded row already has a decimal `Priority` child. [NVIC description](configs/core-peripherals/Nested_Vectored_Interrupt_Controller.scvd) · [Earlier display change in PR #1358](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/pull/1358)

- Add the priority alongside the existing E, P and A indicators. Keep all three indicators in the same order on every IRQ row, including when a bit is zero.
- Decide which number the label promises. The register byte is available now. Matching the logical priority passed to `NVIC_SetPriority()` requires the number of implemented priority bits for the selected core. For example, with three bits, a register byte of `0xA0` represents logical priority `5`. Verify a reliable source of that bit count before promising the logical value.
- Handle fixed-priority exceptions explicitly. The current description assigns negative constants for NMI and HardFault to an unsigned byte field. Test their intended display separately from programmable priorities.

### 2. Make the enabled filter select the correct IRQs

The shared tree filter splits input on whitespace. Each token may match anywhere in the combined row name and value. With the labels used when the issue was reported, `enabled: no, pending: yes` therefore matches both tokens in `enabled: yes`. PR #1358 changed the labels afterward. The counterexample follows from the matcher and the old labels. [Tree filter](src/views/component-viewer/component-viewer-tree-view.ts) · [Existing filter tests](src/views/component-viewer/test/unit/component-viewer-tree-view.test.ts)

- Cover the exact reported query, `enabled: yes`, against one enabled IRQ and one disabled, pending IRQ. Only the enabled IRQ and its ancestor path should be returned on initial filtering.
- Match an NVIC status query against the corresponding status field independently of the visible labels. Preserve the shared component viewer's case-insensitive, multi-token free-text search and its existing expansion behavior.
- Verify that both `E 1` and the reported query `enabled: yes` select the enabled IRQ when a disabled IRQ displays `E 0, P 1, A 0`.

### 3. Show the active filter on hover

The filter button is a native VS Code view-title command with a static title. The shared viewer already holds the filter text and restores it with the view state. [Command and menu contributions](package.json) · [Filter input and persistence](src/views/component-viewer/component-viewer-base.ts)

- First verify whether the supported VS Code API can attach dynamic hover text to that specific button. If it cannot, agree on the alternative placement before moving the control or adding a filter indicator inside the webview.
- On the agreed control, hover should show the exact applied expression after editing and after restoring the view. Clearing the filter should remove the old expression. Cancelling an edit should retain the previously applied expression.

### 4. Preview direct children on hover

The first implementation applies to all rows in Component Viewer and Core Peripherals. The row name heads the tooltip. Its body lists the immediate children in model order, one line per child, using the name and value already formatted by SCVD. For an NVIC interrupt this exposes Index, Enable, Pending, Active and Priority while the row is collapsed. [Provider](src/views/component-viewer/component-viewer-webview-provider.ts) · [Tree row rendering](src/webviews/tree-table/src/tree-row.tsx)

- Read the direct children from the evaluated tree so expansion and filtering do not affect the preview. Keep commas in each child's value on the same line. Leaf rows and rows whose children have no display text use the existing row tooltip.
- Raw register words that the SCVD does not expose as children remain a separate request. A future NVIC hover for those values would need their source register names, indices and sampled hex values.

## Validation

1. Assert that disabled/pending and enabled/active fixtures show `E 0, P 1, A 0` and `E 1, P 0, A 1` respectively, alongside priority. Cover a programmable system exception and a fixed-priority exception. Include external IRQs 31 and 32 to exercise the register-word boundary in the hover output.
2. Extend the shared filter tests with the original query and mixed IRQ states. Exercise ordinary multi-word search and ancestor visibility in the existing suite.
3. Check the hover on collapsed rows, leaves and filtered trees. Verify child order, a value containing a comma, and exclusion of grandchildren. For the separate filter-control request, exercise edit, cancel, clear and restore.
4. Run the focused Jest suites, then `npm run build` and `npm test`. In a debugger session, compare a known configured IRQ priority and raw register values with the collapsed row and hover. Apply `enabled: yes` with a disabled, pending IRQ present.
