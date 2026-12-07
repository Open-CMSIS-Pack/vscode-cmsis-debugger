# Debugger acceptance scenarios

Choose checkpoints by the capabilities they exercise. A human tester and an agent use the same prerequisites, numbered steps and acceptance criteria.

| Scenario | Offline checkpoints | Board or simulator checkpoints |
| --- | --- | --- |
| [1. Launch and debug an application](launch-and-debug.md) | Build the selected Debug context (step 1). | Launch, step and exercise breakpoints on a board or executing simulator. The probe identity check in step 1 requires a physical connection. |
| [2. Run, attach and inspect live state](run-and-inspect.md) | — | Attach to running firmware on a board or simulator with an attachable GDB endpoint. Select optional checks by capability, such as background reads or a second core. The flash-persistence check requires a physical power cycle. |
| [3. Configure, capture and view trace](configure-and-capture-trace.md) | Configure trace and validate settings with pyTS using a built solution (steps 1–3). Replay the supplied CSV with the viewer alone (step 6). | Capture and view a known event (steps 4–5) on a board or simulator that delivers decodable trace. |

## Prepare the run

1. Select the published release, supplied VSIX or local build to test. For a manual run, recording the release or bundle version, or the Git commit hash for a local build, is sufficient.
2. Choose the checkpoints your setup supports and prepare the fixture listed in the scenario. If using hardware, confirm the detected board and probe before programming. If none is suitable, connect another board or choose simulator or offline checkpoints.

For an **out-of-the-box smoke test**, start with a clean VS Code profile, the delivered GDB and an unmodified example compatible with the selected target. Run scenario 1, steps 1–2, then choose **Stop** and verify the session closes. For a full run, use each scenario’s specified fixture.

## Run the checkpoints

Follow the numbered steps and compare what you see in each named VS Code view with its acceptance criteria. If a prerequisite blocks a checkpoint, continue with any independent checks. After the run, restore edited settings and values, remove test breakpoints, close test connections and leave any physical target running.

For automated runs, follow the [agent instructions](AGENTS.md) for evidence collection, the acceptance report and minimal reproducers for failures.