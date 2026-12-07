# Implementation plan for the NVIC view

**Estimate: M (2–5 person-days), with 3 person-days as the planning figure.**
The estimate includes implementation, regression tests and a debugger smoke test. The status labels, raw priority byte in the IRQ row and the reported filter case alone are approximately S (1–2 person-days). The two hover requests and the interpretation of priority account for most of the uncertainty.

The feature request lists priority **High**. This assessment uses `main` at commit `d10c4a3` on 7 December 2026. [Issue #1374](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/1374)

## Changes and acceptance criteria

### 1. Show status and priority in the IRQ row

The NVIC description reads the enable, pending and active bits and populates a priority for each displayed interrupt. External IRQs use IPR bytes. Configurable system exceptions use SHPR bytes. The collapsed row currently shows values such as `E 1, P 0, A 0`. The expanded row already has a decimal `Priority` child. [NVIC description](configs/core-peripherals/Nested_Vectored_Interrupt_Controller.scvd) · [Earlier display change in PR #1358](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/pull/1358)

- Show either `enabled` or `disabled` and the priority in the collapsed row. Append `pending` and `active` independently when their bits are set. A disabled IRQ can still be pending.
- Decide which number the label promises. The register byte is available now. Matching the logical priority passed to `NVIC_SetPriority()` requires the number of implemented priority bits for the selected core. For example, with three bits, a register byte of `0xA0` represents logical priority `5`. Verify a reliable source of that bit count before promising the logical value.
- Handle fixed-priority exceptions explicitly. The current description assigns negative constants for NMI and HardFault to an unsigned byte field. Test their intended display separately from programmable priorities.

### 2. Make the enabled filter select the correct IRQs

The shared tree filter splits input on whitespace. Each token may match anywhere in the combined row name and value. With the labels used when the issue was reported, `enabled: no, pending: yes` therefore matches both tokens in `enabled: yes`. PR #1358 changed the labels afterward. The counterexample follows from the matcher and the old labels. [Tree filter](src/views/component-viewer/component-viewer-tree-view.ts) · [Existing filter tests](src/views/component-viewer/test/unit/component-viewer-tree-view.test.ts)

- Cover the exact reported query, `enabled: yes`, against one enabled IRQ and one disabled, pending IRQ. Only the enabled IRQ and its ancestor path should be returned on initial filtering.
- Match an NVIC status query against the corresponding status field independently of the visible labels. Preserve the shared component viewer's case-insensitive, multi-token free-text search and its existing expansion behavior.
- Validate both the new display and the original query together. Changing the labels alone can turn the false positive into an empty result.

### 3. Show the active filter on hover

The filter button is a native VS Code view-title command with a static title. The shared viewer already holds the filter text and restores it with the view state. [Command and menu contributions](package.json) · [Filter input and persistence](src/views/component-viewer/component-viewer-base.ts)

- First verify whether the supported VS Code API can attach dynamic hover text to that specific button. If it cannot, agree on the alternative placement before moving the control or adding a filter indicator inside the webview.
- On the agreed control, hover should show the exact applied expression after editing and after restoring the view. Clearing the filter should remove the old expression. Cancelling an edit should retain the previously applied expression.

### 4. Show raw register values on hover

The tree-table webview already accepts a tooltip heading and body. The component viewer currently sends the formatted name and value. The NVIC description has access to the register data needed to build a separate hover string. [Provider](src/views/component-viewer/component-viewer-webview-provider.ts) · [Tree row rendering](src/webviews/tree-table/src/tree-row.tsx)

- For an external IRQ, include the source register names, indices and hex values for its ISER, ISPR and IABR words and its IPR byte. Show enough information to identify the IRQ's bit in each word. For a system exception, show only the registers that supply its displayed state.
- Carry the hover text from the SCVD evaluation through the GUI model to the existing tooltip body. Use the same sampled values as the visible row. Rows without custom hover content should keep their existing tooltip.

## Validation

1. Use register fixtures to cover a disabled but pending IRQ, an enabled and active IRQ, a programmable system exception and a fixed-priority exception. Include external IRQs 31 and 32 to exercise the register-word boundary in the hover output.
2. Extend the shared filter tests with the original query and mixed IRQ states. Exercise ordinary multi-word search and ancestor visibility in the existing suite.
3. Check that the component viewer provider sends the expected tooltip body. Exercise filter edit, cancel, clear and restore at the selected UI control.
4. Run the focused Jest suites, then `npm run build` and `npm test`. In a debugger session, compare a known configured IRQ priority and raw register values with the collapsed row and hover. Apply `enabled: yes` with a disabled, pending IRQ present.
