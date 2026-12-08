# NVIC view improvements for issue #1374

The original estimate was M (2–5 person-days including validation). The issue describes the earlier `enabled: yes` labels. PR #1358 introduced the compact E/P/A display before this implementation. [Issue #1374](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/1374) · [Design discussion in #964](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/964#issuecomment-6800264694) · [PR #1358](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/pull/1358/files)

## Implementation and rationale

| Decision | Behavior and reason |
| --- | --- |
| Show status and priority in each IRQ row | `En 1, Pend 0, Act 0, Prio 240` keeps the fields in a fixed order, including zero flags, and makes priority visible at a glance. Both core exceptions and external IRQs reuse the priority shown in the detail row. A signed 16-bit field accommodates the fixed NMI and HardFault priorities (−2 and −1) and the full 0–255 register range. [Issue feedback](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/1374#issuecomment-7486992859) |
| Show one level of detail on hover | In Component Viewer and Core Peripherals, direct children supply their formatted names and values in model order, even when collapsed or filtered. [Webview provider](../../src/views/component-viewer/component-viewer-webview-provider.ts) |
| Include the SCVD item description | The bold item name comes first. Leaves retain their displayed value. Static `item.info` follows the value when present. One blank line separates the header from direct children when both sections contain text. Empty fields take no space. The position above `info` is reserved for a future raw `Value` entry. [Tooltip layout](../../src/webviews/tree-table/src/tree-row-tooltip.ts) |
| Limit the hover preview | Show up to 15 text lines including the heading, plus the section separator and a trailing `...` when entries are omitted. The webview also clamps wrapped text to the available height. This keeps the 13 RTX System entries readable in a sufficiently large viewport and limits long lists such as Vector Handlers. Expand the row for the full list. Interactive scrolling or a `[+]` control would require a hover that stays open while users interact with it. [Review screenshot](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/pull/1408#issuecomment-7486679740) |
| Search for the text as entered | Both views match a case-insensitive, contiguous substring in each name or value cell. Spaces and punctuation count. For example, `En 1` finds enabled IRQ rows and `Prio 240` matches the displayed priority. [Tree filter](../../src/views/component-viewer/component-viewer-tree-view.ts) |
| Defer the active-filter tooltip | Keep the funnel in the native view header. VS Code uses the static command title for its tooltip. A dynamic tooltip on the button would require moving it into the webview below the header. [Decision on #1374](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/1374#issuecomment-7482371956) |

## Remaining work

- **Raw hexadecimal registers.** The NVIC SCVD would need to supply a dedicated tooltip value from the sampled ISER, ISPR and IABR words and the IPR byte for each external IRQ. System exceptions use other registers. The viewer would render that value above `info`. [Filter and raw value discussion](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/1374#issuecomment-7482371956)
- **IRQ bookmarks.** Showing enabled IRQs together with bookmarked IRQs, including disabled ones, is a separate viewer feature. [Issue feedback](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/1374#issuecomment-7486992859)

## Verification

The NVIC test renders the bundled SCVD against register samples and checks the summary and detail priorities for NMI, HardFault, SysTick and two external IRQs. Tooltip tests cover optional fields, direct children and preview truncation. Filter tests cover mixed IRQ states, literal whitespace and ancestor visibility. [SCVD output tests](../../src/views/core-peripherals/core-peripheral-scvd-output.test.ts) · [Tooltip layout tests](../../src/webviews/tree-table/src/tree-row-tooltip.test.ts) · [Provider tests](../../src/views/component-viewer/test/unit/component-viewer-webview-provider.test.ts) · [Filter tests](../../src/views/component-viewer/test/unit/component-viewer-tree-view.test.ts)
