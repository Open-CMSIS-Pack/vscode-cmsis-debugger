# Debugger acceptance scenarios

Choose checkpoints by the capabilities they exercise. A human tester and an agent use the same prerequisites, numbered steps and acceptance criteria.

| Scenario | Offline checkpoints | Board or simulator checkpoints |
| --- | --- | --- |
| [1. Launch and debug an application](launch-and-debug.md) | Build the selected Debug context (step 1). | Launch, step and exercise breakpoints on a board or executing simulator. The probe identity check in step 1 requires a physical connection. |
| [2. Run, attach and inspect live state](run-and-inspect.md) | — | Attach to running firmware on a board or simulator with an attachable GDB endpoint. Select optional checks by capability, such as background reads or a second core. The flash-persistence check requires a physical power cycle. |
| [3. Configure, capture and view trace](configure-and-capture-trace.md) | Configure trace and validate settings with pyTS using a built solution (steps 1–3). Replay the supplied CSV with the viewer alone (step 6). | Capture and view a known event (steps 4–5) on a board or simulator that delivers decodable trace. |

## Prepare the run

### Start a fresh VS Code instance

Use a desktop VS Code version compatible with the debugger candidate. Give the run its own empty user data and extension directories so it starts with fresh settings and extension state. Run this command from a terminal where the VS Code CLI is available.

```sh
code --user-data-dir "<test-root>/user-data" \
  --extensions-dir "<test-root>/extensions" --new-window
```

Replace `<test-root>` with a writable directory dedicated to the run. Keep Settings Sync and extension auto-updates off in the test instance for the duration of the run. Use the default theme for checkpoints that compare breakpoint glyph colors.

### Install the candidate and companion extensions

In the test instance, install the exact published release, prerelease, supplied VSIX, or locally packaged build. For a package file, use **Extensions: Install from VSIX...**. Record the candidate version, platform and channel, the source commit for a local build, and the SHA-256 when a VSIX is available. Verify the installed version in the Extensions view.

Install these sibling extensions in the same instance for a CMSIS solution run.

| Extension | Extension ID | Role in the test setup |
| --- | --- | --- |
| Arm CMSIS Solution | `Arm.cmsis-csolution` | Selects the build context and target-set, builds the solution, and provides its launch and attach actions. |
| Arm Tools Environment Manager | `Arm.environment-manager` | Activates the tool environment and provisions the tools declared by the fixture. |
| CMSIS Developer Assistant | `arm.cmsis-developer-assistant` | Available for separately requested diagnosis. The acceptance scenarios use the VS Code workbench directly. |

Verify that CDT GDB Adapter is installed for launch and attach. Check that the selected inspection checkpoints have their companion views available through Memory Inspector, Peripheral Inspector, and Serial Monitor as applicable. Record the versions of the installed extensions and the debugger tools resolved by the test window. The [offline CSV replay](configure-and-capture-trace.md) can also run on its own with the debugger candidate installed.

### Prepare the fixture and target

1. Select the checkpoints your setup supports. Make a writable copy of the scenario fixture and regenerate the build files if the copy came with a cache from another path.
2. Open the fixture folder in the isolated window. If **Arm Environment Activation** prompts for the fixture, choose **Allow For Current Workspace** and wait for activation. Confirm that the fixture's compiler, packs and any simulator or adapter tools are available.
3. Select the Debug context and target-set in CMSIS Solution. Build at the scenario's build step or before any checkpoint that requires an existing build. Verify that the image, debug symbols and generated run configuration belong to the selected context. Open **Run and Debug** and verify the intended launch or attach configuration. Check the resolved GDB and debug server before loading firmware.
4. For physical hardware, confirm the board and probe before programming. For a simulator, verify that it supports the selected launch, attach or trace checkpoints. For serial checks, confirm the UART port or model endpoint and any applicable framing. Run the independent offline checks if the target is unavailable.

For an **out-of-the-box smoke test**, use the fresh instance, the delivered GDB and an unmodified example compatible with the selected target. Run scenario 1, steps 1–2, then choose **Stop** and verify the session closes. For a full run, use each scenario’s specified fixture.

## Run the checkpoints

Follow the numbered steps and compare what you see in each named VS Code view with its acceptance criteria. If a prerequisite blocks a checkpoint, continue with any independent checks. After the run, restore edited settings and values, remove test breakpoints, close test connections and leave any physical target running.

For automated runs, follow the [agent instructions](AGENTS.md) for evidence collection, the acceptance report and minimal reproducers for failures.
