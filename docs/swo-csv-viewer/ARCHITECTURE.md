# Trace Data Viewer Architecture

The Trace Data viewer is a read-only VS Code custom editor. The Extension Host is
authoritative for file access, parsing, filtering, sorting, and row ordering.
The React webview requests and renders only the visible rows plus a small
overscan.

## System structure

```mermaid
flowchart LR
    VSCode[VS Code custom editor]
    Provider[SwoCsvEditorProvider]
    Store[SwoCsvRowStore]
    Memory[In-memory store]
    Indexed[Indexed store]
    External[External merge index]
    Protocol[Typed message protocol]
    Webview[React webview]
    Virtualizer[TanStack Virtual]
    Logger[Extension logger]

    VSCode --> Provider
    Provider --> Store
    Store --> Memory
    Store --> Indexed
    Indexed --> External
    Provider <--> Protocol
    Protocol <--> Webview
    Webview --> Virtualizer
    Provider --> Logger
```

## Raw capture conversion

The extension watches `.trace/` in the active solution folder for new or
updated `<solution-set>.SWO.raw`, `<solution-set>.TB.raw`, and
`<solution-set>.TB_<name>.raw` captures. It queues decoding after one second
without raw-file writes. When the queued work starts, the controller runs
`ctrace` for the selected solution set if a changed capture for that set still
exists. The decoder replaces the `.raw` extension with `.csv`, so
`Demo+Board.TB_MTB.raw` produces `Demo+Board.TB_MTB.csv`.
[CTraceController](../../src/features/trace/ctrace-controller.ts)

## Editor integration

The extension contributes read-only custom-editor registrations backed by one
`SwoCsvEditorProvider` instance:

- `*.swo.csv`, `*.tb.csv`, and `*.tb_*.csv` use the table viewer
  by default.

VS Code owns editor selection and the native **Reopen With** and
**Open in Text Editor** actions. The feature contributes no duplicate editor
action commands.

Each resolved editor owns isolated row-store, filter, sort, file-watcher, and
message-handler state. The provider creates a Content Security Policy
restricted webview, chooses a row store, publishes table state, serves row
ranges, reloads changed resources, and validates selection messages before
logging them.

An incrementing generation prevents an older asynchronous load or view update
from replacing newer state. Row stores also reject obsolete derived views before
they replace active row ordering, so unfinished scans cannot overwrite a newer
filter or sort. The webview debounces filter input before sending it to the
host. The row store and file watcher are disposed with the webview panel.

Automatic opening after pause-triggered trace decoding is controlled by
`vscode-cmsis-debugger.openCapturedTraceAfterDecode`, which defaults to `false`.
Decoding still completes when this setting is disabled, but does not
automatically open or focus the capture editor. When enabled, the trace
controller asks the captured-trace resolver to open and focus the decoded
capture. The resolver reuses an existing matching custom-editor tab's group,
or opens a new capture beside the current editor. Explicit capture-opening
actions remain available independently of the automatic-opening setting.

## Storage modes

The provider selects a store from the source file size.

| File size | Store | Description |
| --- | --- | --- |
| Up to 20 MiB | In-memory | Parses the complete CSV and retains all rows and cells. Filtering creates matching row references and sorting reorders a copied reference list. |
| Over 20 MiB | Indexed | Leaves the CSV on disk and builds a compact index of every record's byte offset and length. Rows are read and parsed on demand. Filtering and sorting produce a display-order `Uint32Array` of source row IDs. |
| Over 300 MiB when sorted | External merge | Sorts bounded batches of keys and row IDs into temporary runs, then merges the runs into a disk-backed display-order index. |

The original CSV is never modified.

### Memory characteristics

An in-memory CSV can occupy substantially more memory than its file size
because JavaScript strings, arrays, and row objects have overhead. Clearing a
filter or sort releases its derived reference array for garbage collection,
while the parsed source table remains loaded.

The indexed store retains record locations and an optional display-order row
ID array instead of every cell. A one-million-entry `Uint32Array` occupies
about 4 MiB. Visible rows are read from their indexed byte ranges rather than
retained as a complete parsed table.

External merge sorting retains one bounded run batch and merge buffers in
memory. Temporary runs contain sort keys and row IDs, not complete CSV rows.

## Loading and parsing

The provider checks local file size before loading. Small files are parsed
completely. Large files are scanned in byte chunks to build record locations
while preserving quoted commas, escaped quotes, UTF-8 boundaries, and newlines
inside quoted fields.

For indexed files, a requested row range is loaded by reading the corresponding
byte span, decoding UTF-8, and parsing the records. Adjacent records are grouped
into one read.

The indexed store opens the local file once and uses that same handle for file
metadata, record indexing, and subsequent row reads. Replacing the file at its
path therefore cannot mix an index from one file with rows from another.
Initialization failure cancels indexing, waits for it to settle, and closes
the handle. Disposal likewise waits for indexing to stop before closing it.
This protects against path replacement, not in-place modification of the open
file; the handle is not an immutable content snapshot.

Non-local URI schemes use `vscode.workspace.fs`, preserving compatibility with
remote and contributed file-system providers. These resources use the
in-memory parsing path because Node.js file handles and byte-offset reads apply
only to local files.

## Table model

The table model is independent of VS Code and the browser. It defines:

- Column names parsed from the first CSV record.
- Rows with immutable cell values and a stable `sourceRowIndex`.
- A malformed-row count for records normalized to the header width.
- Case-insensitive substring filters combined with logical AND.
- Stable, case-insensitive natural sorting by a CSV column or source row index.

Short rows are padded with empty cells. Excess cells are joined into the final
column. Sorting uses the source row index as its tie-breaker, preserving file
order for equal values. Clearing the sort restores filtered rows to file order.

The source row index is zero-based among non-empty data records; the header is
not counted. It remains stable across filtering and sorting.

## Filtering and sorting

Filtering precedes sorting. The indexed store must scan source records for
case-insensitive substring filters, then retains matching source row IDs. When
no value-column sort is active, matches are collected directly as numeric row
IDs without allocating sort-key objects. A descending source-row sort reverses
that compact list.

When a value-column sort is active, every filter update also extracts sort keys
and re-sorts the matching rows. This preserves the selected ordering but means
filter latency includes both the full source scan and the sort of the result.
The webview waits 250 ms after the latest filter keystroke before publishing
`setFilters`, preventing intermediate input values from starting redundant
million-row scans.

Sorting extracts the selected column value and source row ID. Files up to
300 MiB sort these entries in memory. Larger files create bounded sorted runs
and perform a k-way merge into a binary row-ID index under the system temporary
directory.

All storage modes use the same natural comparator and source-row tie-breaker,
so switching storage strategy does not change visible ordering.

The row-store update contract returns scan, sort, materialization, and result
count metrics. The provider logs operation start, host completion, and first
rendered rows for both filtering and sorting. External sorts additionally
report run creation and merge timings. These measurements distinguish host
data processing from range retrieval and webview rendering.

## Finding cell text

The webview owns a VS Code-themed Find bar rather than enabling native webview
Find. Native Find can only search rendered DOM text, whereas the table renders
only a visible row window. Ctrl+F/Cmd+F opens the bar; next/previous navigation
uses Enter/Shift+Enter or F3/Shift+F3 and wraps through the current filtered,
sorted view. Searches match case-insensitive literal text in parsed data cells,
not CSV delimiters, column headers, or the synthetic row-index column.

The host searches through the row-store range API in bounded batches and
retains only the current match, not a full-table match list. Search results
contain display row index, stable source row identity, column index, and UTF-16
text offsets. Periodic event-loop yields and abort checks allow newer queries,
closing Find, table updates, reloads, and disposal to cancel obsolete work.
Request IDs and view revisions prevent stale results from becoming active.
Search waits while indexing, loading, or updating and restarts once the view
is stable.

The Find bar uses Codicon navigation buttons and disables them when no results
are found. The no-results status uses the theme's error foreground color.
Pending searches show a left-to-right gradient line above the status, using
`progressBar.background`; reduced-motion preferences keep the line static.

The webview scrolls the active match into view and highlights all occurrences
in rendered cells. Active-cell and active-text styling is independent of row
selection, so Find never changes selected rows, clipboard contents, or
trace-configuration activation. Escape closes Find without clearing selection.

## Temporary files

External indexes and merge runs use a unique directory created by Node.js
`mkdtemp()` below `os.tmpdir()`. This selects the portable system or user
temporary location on Windows, macOS, and Linux. Child paths use `path.join()`.

The external row index owns its temporary directory and removes it recursively
when disposed. Reloading or closing the document disposes the active row store
and its temporary resources.

## Host-webview protocol

The host and webview share a discriminated TypeScript message protocol.

Host-to-webview messages:

- `tableState` publishes columns, filtered row count, loading state, parse
  warnings, errors, and restored row selection.
- `findResult` returns the current cell/text match or a no-match/error result,
  correlated with the search request ID and view revision.
- `rows` returns a bounded range with its request identifier and starting
  offset.

Webview-to-host messages:

- `requestRows` requests the currently visible row interval.
- `setFilters` replaces the active per-column filters.
- `setSort` replaces or clears the active sort.
- `find` requests a next/previous match for a query in the current view.
- `cancelFind` aborts an outstanding search without changing row selection.
- `selectionChanged` reports row-selection intervals, caret, and anchor so the
  host can retain selection across view updates and source reloads.
- `cellSelected` reports the source row, CSV column, column name, and raw value.
- `copyRows` requests clipboard serialization for compact display-index
  intervals.
- `rowsRendered` confirms that a requested range has rendered for performance
  diagnostics.

```mermaid
sequenceDiagram
    participant View as React webview
    participant Host as Editor provider
    participant Store as Row store

    View->>Host: setFilters or setSort
    Host->>Store: Apply derived view
    Store-->>Host: Row count and timing
    Host-->>View: tableState
    View->>Host: requestRows(start, end, requestId)
    Host->>Store: getRows(start, end)
    Store-->>Host: Visible rows
    Host-->>View: rows(requestId, bounded range)
    View->>Host: rowsRendered(requestId)
```

Request identifiers protect the webview from stale range responses. Every
table-state revision triggers a fresh visible-range request, including filter
changes that do not alter the result count.

## Webview

The browser bundle is a React application using TanStack Virtual. It retains
only the current visible row window. It owns filter input values, three-state
header sorting, resizable column widths, scroll position, virtual row
measurements, compact row-selection intervals, the logical row caret and range
anchor, the filter debounce timer, and the latest accepted request identifier.
Filter text updates immediately in the webview while the host receives only
the settled value.

The first `#` column displays the stable source row index. It is presentation
metadata rather than a CSV column, so CSV column indices remain unchanged in
filtering and selection messages.

## Selection boundary

The browser-independent `csv-table-navigation.ts` module resolves click targets,
row-selection changes, keyboard movement modes, and context-menu item indices.
It reuses the shared row-selection helpers and accepts normalized modifier flags
rather than React events. The React viewer applies the resulting state and owns
event handling, DOM measurement, focus, scrolling, and host messages. Pure
navigation tests cover modifier precedence and row/cell mode transitions.

Plain clicks on CSV data cells first select their row. A later click on an
already selected row enters cell selection at the clicked column. Further
clicks within that row move the cell selection; clicking another row selects
that row first. The second click of a double-click does not change selection;
double-click actions are reserved for future use.

With the grid focused, unmodified Left or Right enters cell selection at the
first data column of the row caret, or the first visible row when no caret
exists. Left and Right move between data columns. Left from the first data
column returns to row selection. Up and Down always enter row selection and
move one row; Page Up and Page Down enter row selection and move one visible
page. Home and End select the first and last row in row mode. Shift extends the
row range, while Ctrl/Command moves only the row caret. Navigation scrolls only
when the destination is outside the visible viewport, including with compressed
scrollbars for large tables. Escape clears the selection. Cell selection is
cleared on a new table view after filtering, sorting, or source reloads;
indexing progress and row-window responses do not clear it.

Clicking the synthetic row index always enters row selection. Shift-click
extends the row range and Alt-click toggles a row, including when clicking a
data cell. Ctrl/Command-click retains the trace-navigation integration described
below.

Shift+F10 and the Context Menu key open the grid context menu at the active
cell or row caret and focus its first enabled item. Up/Down and Home/End move
between enabled menu items. Escape dismisses the menu without clearing the
selection, and copying returns focus to the grid. Tab dismisses the menu and
continues focus navigation. Copy Value requires a cell target; Copy Row
requires a row target. Mouse context menus outside rows leave both actions
disabled.

Multi-row selection is maintained by the webview and mirrored in the host for
retention across updates. It is represented by
normalized display-index intervals rather than a set of source rows, so large
contiguous selections have constant memory cost. Pointer and keyboard
navigation maintain a logical caret and range anchor. The shared scroll-geometry
helper reveals the caret while focus remains on the persistent grid container,
so virtual row unmounting does not discard keyboard focus.

Filtering, sorting, and source reloads change display-index meaning, so the host
captures row identities before an update and restores selection, caret, and
anchor at their new display positions afterward:

- Filter and sort changes match rows by `sourceRowIndex`. Selected rows that
  remain in the resulting view stay selected; rows filtered out are dropped.
- Source reloads match rows by the raw `cycles` value and its occurrence order
  within the active view. The `cycles` column name is matched case-insensitively.
  Duplicate values are distinguished by occurrence order, not by full record
  content. Missing selected identities are dropped, and missing caret or anchor
  identities become unset.
- A reload clears selection if either table lacks a `cycles` column or no
  selected identities remain in the resulting view.

This implements [issue #1189](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/1189),
which requires keeping row selection after view refresh, particularly after
step, pause, or a breakpoint hit. Reloads reapply the active filters and sort
before restoring selection; they do not reuse old display indices as row
identities. Hiding the editor does not clear selection or scroll state because
the custom editor retains its webview context.

Right-click selection is resolved before opening the clipboard context menu:

- Right-clicking a selected row preserves all selection intervals, the caret,
  and the anchor, regardless of modifiers.
- Right-clicking an unselected row without Shift or Alt replaces the selection
  with that row and sets both caret and anchor to it.
- Shift or Alt plus right-click on an unselected row adds only that row to the
  existing selection and sets both caret and anchor to it. Shift does not
  select an intervening range, and Alt never removes an already selected row.

This policy applies to the synthetic row-index cell and to Shift/Alt-right-click
on CSV data cells. A plain right-click on a data cell preserves an existing row
selection if that row is selected; otherwise it selects that single cell.
Right-click does not emit a cell-navigation event.

Ctrl/Command-click on a cell emits a singular integration event rather than the full
row selection. The webview sends its source coordinates and value to the
provider. The provider reads the authoritative source row and verifies the row,
column name, and value. For navigable trace records, it resolves the matching
trace configuration reference from the CSV `type`, `stream`, and `index`
columns and focuses that reference in the Trace Configuration view. Invalid or
stale cell events are discarded with a warning.

Ctrl/Cmd+C sends the selected display-index intervals to the provider. The
context-menu actions use the same request. The provider validates their
normalized bounds, reads rows from the active store in bounded batches,
serializes data cells as CSV in current display order, and
writes one CRLF-delimited value to the VS Code clipboard. Clipboard exports are
limited to 50 MiB to avoid exhausting extension-host memory; larger selections
show a warning without publishing partial content. The synthetic `#` column is
excluded. A reload or panel disposal cancels clipboard publication.

When a single cell is selected, the same copy request includes its column index
and a single-row interval. The provider validates both coordinates and reads the
cell from the active store. It copies the raw cell value without CSV quoting or
a trailing newline, including empty cells, subject to the same stale-view and
clipboard-size checks.

The context menu offers **Copy Value** for the right-clicked data cell and
**Copy Row** for its complete CSV row, regardless of the current selection.
Copy Value is disabled on the synthetic row index. Both actions are disabled
when right-clicking outside a row. A new table view closes the menu so its
coordinates cannot refer to a different row after sorting, filtering, or reload.

## Build boundaries

The Extension Host and browser code compile as separate targets:

- The root TypeScript project excludes `src/webviews/**/*`.
- The webview TypeScript project includes the CSV viewer source.
- Webpack builds the provider into the Node.js extension bundle.
- A separate web-target bundle emits the viewer JavaScript and CSS under
  `dist/webviews`.

`@tanstack/react-virtual` is a runtime dependency of the browser bundle only.

## Invariants

- The Extension Host is authoritative for file content and derived row order.
- The webview never receives the complete table in one message.
- Filtering precedes sorting, and range slicing occurs last.
- A filter update reapplies the active sort to matching rows.
- Source row indices do not change when rows are filtered or sorted.
- CSV column indices exclude the synthetic `#` column.
- Storage mode does not change filter or sort semantics.
- The custom editor is read-only and never writes to the source CSV file.
- Cell-selection payloads are validated before future integrations consume
  them.
