# NVIC view improvements for issue #1374

The original estimate was M (2–5 person-days including validation). The issue describes the earlier `enabled: yes` labels. PR #1358 introduced the compact E/P/A display before this implementation. [Issue #1374](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/1374) · [Design discussion in #964](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/964#issuecomment-6800264694) · [PR #1358](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/pull/1358/files)

## Implementation and rationale

| Decision | Behavior and reason |
| --- | --- |
| Keep E/P/A in the IRQ row | All three bits appear in a fixed order, including zeroes. This makes rows such as `E 1, P 0, A 0` easy to compare vertically. |
| Show one level of detail on hover | In Component Viewer and Core Peripherals, each direct child contributes its formatted name and value, in model order, even when collapsed or filtered. This exposes the IRQ priority without expanding the row or reading the target again. [Webview provider](src/views/component-viewer/component-viewer-webview-provider.ts) |
| Include the SCVD item description | The bold item name comes first. Leaves retain their displayed value. Static `item.info` follows the value when present. One blank line separates the header from direct children when both sections contain text. Empty fields take no space. The position above `info` is reserved for a future raw `Value` entry. [Tooltip layout](src/webviews/tree-table/src/tree-row-tooltip.ts) |
| Search for the text as entered | Both views match a case-insensitive, contiguous substring in each name or value cell. Spaces and punctuation count. Typing `E 1` therefore excludes `E 0, P 1, A 0`. Checking each cell separately also prevents a child named `Active` with value `1` from matching across the column boundary. The same rule works for other SCVDs without interpreting words such as `enabled`. [Tree filter](src/views/component-viewer/component-viewer-tree-view.ts) |
| Defer the active-filter tooltip | Keep the funnel in the native view header. VS Code uses the static command title for its tooltip. A dynamic tooltip on the button would require moving it into the webview below the header. [Decision on #1374](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/1374#issuecomment-7482371956) |

## Remaining work

- **Raw hexadecimal registers.** The IRQ tooltip shows the values already exposed as children. A separate change would need to associate each IRQ with its sampled ISER, ISPR and IABR words and its IPR byte. System exceptions use other registers. [NVIC description](configs/core-peripherals/Nested_Vectored_Interrupt_Controller.scvd)

## Verification

The tooltip tests cover item descriptions, optional fields, separators and leaf values. The provider tests cover collapsed and filtered rows, direct children and child order. The filter tests cover mixed IRQ states, literal whitespace, the earlier labels and ancestor visibility. All eight E/P/A combinations were also checked against each of the six bit queries. [Tooltip layout tests](src/webviews/tree-table/src/tree-row-tooltip.test.ts) · [Provider tests](src/views/component-viewer/test/unit/component-viewer-webview-provider.test.ts) · [Filter tests](src/views/component-viewer/test/unit/component-viewer-tree-view.test.ts)
