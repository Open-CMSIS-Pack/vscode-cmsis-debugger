# 3. Configure, capture and view trace

## Prerequisites

- **Configuration (steps 1–3, no connected target).** Open a working copy of a CMSIS solution with CMSIS Solution and CMSIS Debugger installed. Select a target-set with a trace-capable processor and a debug adapter template that exposes trace settings. Build the context so its ELF and active `.cbuild-run.yml` are available. Record the extension, adapter template and pyTS versions, target-set and processor. Start with trace capture off.
- **Live capture (steps 4–5).** Select one source that the firmware can stimulate on demand or periodically. Record the stimulus, expected record fields and capture interval before starting. For example, with periodic SysTick and exception trace, expect exception 15 entering (`0x1`) and exiting (`0x2`). A board needs a supported capture path, such as routed SWO with the correct pin and clocks, or a readable trace buffer. A Fast Model or another simulator qualifies if it delivers a trace stream or buffer the debugger can decode. A GDB connection alone establishes debug access only.
- **Offline viewer (step 6).** Use the sample below in any workspace with the candidate debugger installed. This checkpoint can run on its own, including after a blocked capture.

Select the applicable checkpoints before the run. Record **N/A** for an unsupported capability, **Blocked** for a missing prerequisite and **Fail** when an applicable action produces the wrong result. Record the timeout used for validation, conversion and capture.

## Steps and acceptance criteria

| Step | Execute in VS Code | Accept when |
| --- | --- | --- |
| 1. Activate the transport | Observe the trace-off state in **Trace Generation**. Open **CMSIS Solution → Manage Solution** for the active target-set. Select the adapter and open its trace settings dialog. Enable the supported transport and select file capture. For SWO, enter the fixture’s trace input clock and wire rate in the units shown. Save, close and reopen Manage Solution. | The dialog retains the transport, capture mode and applicable clocks. The active debugger entry in `csolution.yml` agrees with the UI after converting the displayed clocks to Hz. Once the active build context refreshes, **Trace Generation** shows the processor’s source controls. If the candidate was expected to expose the control and it is missing, record the failure. An already configured solution can still be used for later steps. |
| 2. Save source settings and verify pyTS | In **Trace and Live View → Trace Generation**, select the processor and enable the source chosen for this run, such as **Exceptions**. Make a change from the saved baseline, then **Save**. Wait for background conversion and reopen the view. | The UI retains the choice, the active `.cmsis/*.ctrace.yml` records it, and pyTS produces an updated production `.trace/*.ctrace-run.yml` for that context. Verify the generated setup reflects the changed source. Keep the before/after difference and the conversion output with the report. |
| 3. Flag and correct an invalid setting | With DWT data trace supported, add an enabled write trace for a symbol confirmed absent from the ELF (e.g. `acceptance_missing_symbol`). Wait for validation, hover over the error, then collapse the section. Replace the location with a known writable global from the ELF. For a different source, use a documented invalid/valid pair and record both values. | The UI marks the offending setting, the tooltip identifies the problem, and the collapsed section still flags it. The indicator clears after correction. Use **Revert** to discard the trial edits and verify the saved source from step 2 is still enabled. |
| 4. Capture a known event | Record existing capture paths and row counts, or use a clean fixture copy. Start debugging with the saved settings, run the agreed stimulus for the recorded interval, then **Pause**. Wait for decoding to finish. | A new or extended trace CSV appears in `.trace/`. For a named buffer, `<solution-set>.TB_<name>.raw` produces `<solution-set>.TB_<name>.csv` with the same buffer name. Its new rows contain the predicted event fields from this run. Save the CSV and record its path and one matching row. An empty file, headers alone or a match only in earlier rows fails this check. |
| 5. View the live result | While paused, choose **Show Captured Trace** in the debug toolbar and select the just-recorded capture if offered. Find the matching row from step 4. | The built-in **Trace Data** editor opens that capture as a table. Its column headings and the event fields in the selected row match the saved CSV. |
| 6. Replay a CSV offline | Save the sample below as `acceptance.swo.csv` in the test workspace. Open it from Explorer in **Trace Data** (use **Reopen Editor With…** if a user preference selects another editor). Filter the `value` column to `0x2`, then clear the filter. | The table initially shows two records. Filtering leaves only cycle 120, exception 15, value `0x2`. Clearing restores both rows. Report this verdict separately from live capture and its toolbar action. |

```csv
cycles,stream,type,source,value,pc,offset,note
100,,exception,15,0x1,,,
120,,exception,15,0x2,,,
```

After a live run, preserve the capture and finish the debug session as described in the [agent instructions](AGENTS.md). Restore the starting solution and trace settings in the fixture.
