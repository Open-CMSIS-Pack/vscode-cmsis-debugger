# Running the acceptance scenarios

## Select the extension build

- Use the candidate requested by the user. For a **local workspace build**, record the commit, any local changes, platform and tool channel. Build and package it with the repository scripts. For a **supplied VSIX**, record the file and its SHA-256. For a **published release**, select the exact version, platform and release or prerelease channel from Marketplace or GitHub and record the listing or asset link.
- Confirm the candidate with the user if the request leaves the source or version ambiguous. In the test window, verify the active extension version and the resolved GDB and debug server paths before loading firmware. Record the VSIX SHA-256 when a package file is available and capture resolved bundled tool versions, including workflow artifact IDs for nightly pins.

## Choose the target

- Auto-detect connected candidates with the CMSIS Developer Assistant. Use `serial_list_ports` for USB interfaces and `check_target_connection` when a debug session exists. A USB interface identifies a candidate. Confirm the intended board and probe with the user before programming.
- If no suitable board is detected, offer to wait for the user to connect one or continue with simulation-only coverage. If the detected board is unsuitable or the user wants another, let them connect it and repeat detection. Run the simulator checkpoints once the user chooses that option.

## Run the scenarios

Before starting, save the run inputs. Record the VSIX checksum, fixture source and image checksums, board or model settings, and the build context, compiler, packs and extension versions. Record which scenario rows apply, the actual source lines and symbols for each checkpoint, and any timeout or refresh interval used for a verdict. Keep the fixture source or exact base revision and patch, resolved pack list, and generated launch configuration with the report so a rerun can use the same inputs.

1. **Match the window to the fixture.** Start with `cmsis-help`. Open the scenario’s solution with `cmsis_action open_solution`. Use `list_debug_windows` to match its workspace path and `select_debug_window` if needed. In the **Arm Environment Activation** modal, choose **Allow For Current Workspace** and wait for activation to finish before building. During automated runs, choose **Cancel** if CMSIS Developer Assistant asks to add or update its tool rules in `AGENTS.md`. If the window is missing, inspect it for a startup or Workspace Trust prompt. Ask the user only for a decision they must make, then recheck registration before building or loading.
2. **Check UI control before programming.** Use a desktop workbench driver, such as a Playwright Electron harness, on that same VS Code window. Open the Run and Debug view and verify you can read its title. Use screenshots for glyphs and colors, the accessibility tree for labels, and clipboard readback immediately after a Copy action.
3. **Run each scenario in order.** Use the named UI controls for interaction checks. Follow the workspace CMSIS rules for board access, build/load actions and serial I/O. Use MCP results to verify target state. A breakpoint hit confirms the stop location. Its glyph requires a UI observation. Observe live updates while the target runs.
4. **Report each checkpoint.** Record the scenario and step, verdict, and a concrete observation such as the source line, displayed value or screenshot. If a UI surface is inaccessible, mark the affected assertion **Blocked** and continue independent checks. Use **N/A** for an excluded target capability, such as a second core on the NUCLEO-L552ZE-Q.
5. **Finish the session.** Restore edited values, remove test breakpoints, close test-owned connections and leave the physical target running. Report the last completed step and any blocker so the run can resume.

## Acceptance test report

- Save one Markdown report per run alongside its evidence in the run's output directory. Include the date, source commit, VSIX version and SHA-256, tool channel and resolved versions, fixture and build context, and any deviations from the scenario setup.
- Record the detected target, confirmed probe or chosen simulator, and which scenarios ran on it.
- Give each checkpoint or separately observable assertion a row with the scenario and step, expected result, actual observation, verdict, and evidence link where available. Keep the first result when retrying and add the retry as another observation. Use **Blocked** when a prerequisite prevents a check and **Not run** when the run never reached it.
- Summarize the verdict counts, open failures or blockers, and cleanup state before the appendix. Keep the report with its logs, screenshots, and other evidence so another runner can reproduce the result.

### Appendix — Minimal reproducers

- Add an entry for each failed checkpoint and reference its scenario and step. Give the required candidate, fixture, target and starting state. Link to the recorded setup for shared inputs and call out settings that affect the failure.
- List the shortest steps known to reach the failure. Include exact UI actions or CMSIS tool calls, relevant source locations, and any required timing.
- State the expected result and the observed result. Include the exact error when available and link to the supporting evidence. Record whether the shortened sequence was verified, along with the number of attempts and failures. If it could not be verified, keep the original failing sequence and mark the shortened sequence unverified.
