# Change Log

## 1.12.0

- Contains improvements to [trace generation](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger?tab=readme-ov-file#using-trace) and [trace data inspection](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger?tab=readme-ov-file#using-trace).
    - Adds Ctrl+F/Cmd+F text search to the Trace Data table, with match highlighting and next/previous navigation across offscreen records.
    - Adds single-cell selection, keyboard navigation, and copy actions for individual values and rows in the Trace Data table.
    - Adds data trace entries from symbols or expressions in the source editor, Watch, and Live Watch context menus.
    - Improves trace validation errors when symbol resolution is unavailable because an ELF file is missing.
- Adds support for Arm Cortex-M42.
- Adds Security Attribution Unit (SAU) [core peripheral](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger?tab=readme-ov-file#core-peripherals) view.
- Enhances NVIC and Fault Reports core peripheral views.
- Fixes duplicate command registration with the CDT GDB Adapter extension.
- Includes updated [pyTS v1.1.0](https://github.com/Open-CMSIS-Pack/pyTS/releases/tag/v1.1.0)
    - Adds support for Arm Cortex-M42.
    - Gracefully reports missing elf files for symbol resolution.
    - Marks generated `*.ctrace-run.yml` files as do not edit.
- Includes updated pyOCD distribution ([pyOCD v0.47.0](https://github.com/pyocd/pyOCD/releases/tag/v0.47.0))
    - Adds support for CMSIS-Pack management using [`cpackget`](https://open-cmsis-pack.github.io/cmsis-toolbox/build-tools/#cpackget-invocation), enabling target support based on the [installed target index](https://open-cmsis-pack.github.io/cmsis-toolbox/build-tools/#installed-target-index).
    - Adds support for Arm Cortex-M42.
    - Shows debug probe information with `info` subcommand even if target is not connected.
    - Unifies log messages across `gdbserver` and `run` subcommands. Use prefixes to identify messages from core, GDB client, and RTT channel.
    - Automatically reduces logging verbosity during target discovery for `cbuild-run` targets. User configurations can override this behavior.
    - Improves GDB Server support:
        - Fixes spurious socket errors on client disconnect.
        - Shuts down the affected GDB server when background target monitoring encounters an unexpected error.
    - Improves RTT support:
        - Resolves relative RTT and SystemView recording file paths against the `*.cbuild-run.yml` file location.
        - Honors the `file-in` and `file-out` settings in `*.cbuild-run.yml`.
        - Keeps other RTT channels working when SystemView configuration is unavailable.
        - Reduces repeated warnings on failures in `gdbserver` and `run` subcommands.
    - Improves Debug Sequence support:
        - Reliability of Python interpreter selection for `RunPythonScript` debug access function.
        - Performance of `BufferRead` and `BufferWrite` debug access functions.
    - Fixes JTAG debug protocol selection for ST-Link (previously hardcoded to SWD).
    - Fixes debug probe lock not being released when exceptions occur during DAP access.
- Includes [ctrace v1.0.1](https://github.com/Open-CMSIS-Pack/devtools/releases/tag/tools%2Fctrace%2F1.0.1).
- Includes [arm-none-eabi-gdb v15.3.1](https://artifacts.tools.arm.com/arm-none-eabi-gdb/15.3.1/). See the [release notes](https://gitlab.arm.com/tooling/gnu-toolchains-for-arm/-/blob/releases/15.3.rel1/release_notes.md).
- Minimum extension versions required for CMSIS Debugger v1.12.0:
    - [Arm CMSIS Solution extension v1.74.0](https://marketplace.visualstudio.com/items?itemName=Arm.cmsis-csolution)
    - [CDT GDB Adapter extension v3.0.0](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.cdt-gdb-vscode)
    - [Memory Inspector v1.3.0](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.memory-inspector)
    - [Peripheral Inspector v1.11.0](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.peripheral-inspector)
    - [Serial Monitor v0.13.1](https://marketplace.visualstudio.com/items?itemName=ms-vscode.vscode-serial-monitor)
    - [RTOS Views v0.0.18](https://marketplace.visualstudio.com/items?itemName=mcu-debug.rtos-views)
- See [CMSIS Debugger 1.12.0 project board](https://github.com/orgs/Open-CMSIS-Pack/projects/21/views/19) for a full list
of enhancement requests and defects addressed in this release.

## 1.10.1

- Enables automatic decode of raw trace capture to CSV on raw trace file updates.
- Improves user interaction with Trace Generation view controls.
- Includes updated ctrace distribution ([ctrace v1.0.1](https://github.com/Open-CMSIS-Pack/devtools/releases/tag/tools%2Fctrace%2F1.0.1))
    - Fixes missing ITM channel 0 data in CSV output.
    - Adds CLI argument `-c, --channel` to explicitly select which captured channels (`SWO`, `TB`) to decode.
- Includes updated pyOCD distribution ([pyOCD v0.46.1](https://github.com/pyocd/pyOCD/releases/tag/v0.46.1)).
    - Fixes `gdbserver` resume and step operations when BKPT instruction check cannot read memory for current PC.
    - Enhances CMSIS debug sequence support
        - Adds handling for `__connection` bit 18 which indicates that the target must halt after a reset sequence.
        - Fixes `Message` debug access function execution errors by adding support for missing format specifiers.
        - Aborts debug sequence execution when calling `Message` with parameter `2` (error message).
    - Enhances CMSIS-DAP support
        - Recovers from SWD transfer errors.
        - Gracefully handles unexpected zero-length USB packets after full-size USB responses.

## 1.10.0

- Adds workflows for [trace generation](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger?tab=readme-ov-file#using-trace), SWO and Trace Buffer capture to raw binary files, and decode to CSV output files and their inspection.
    - Workflows are based on the proposal for the [CMSIS Trace solution](https://open-cmsis-pack.github.io/cmsis-toolbox/Experimental-Features/#tools-and-extensions).
    - Trace Buffer support is at preview quality and requires updates to trace support in DFPs.
- Adds the [`Trace Generation`](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger?tab=readme-ov-file#trace-generation) view to create and edit [`*.ctrace.yml`](https://open-cmsis-pack.github.io/cmsis-toolbox/Experimental-Features/#file-structure-of-ctraceyml) files for the active CMSIS solution. It follows solution and target changes, validates edited settings, and allows to apply changes even during a running debug session.
- Adds [`Trace Data`](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger?tab=readme-ov-file#review-captured-trace-data) view which supports display of trace CSV files, filtering, sorting, and linking from CSV records back to their configurations in the [`Trace Generation`](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger?tab=readme-ov-file#trace-generation) view.
- Adds [pyTS v1.0.0](https://github.com/Open-CMSIS-Pack/pyTS/releases/tag/v1.0.0) CLI tool that converts [`*.ctrace.yml`](https://open-cmsis-pack.github.io/cmsis-toolbox/Experimental-Features/#file-structure-of-ctraceyml) files into [`*.ctrace-run.yml`](https://open-cmsis-pack.github.io/cmsis-toolbox/Experimental-Features/#file-structure-of-ctrace-runyml) files with trace source programming instructions for the debug adapter.
- Adds [ctrace v1.0.0](https://github.com/Open-CMSIS-Pack/devtools/releases/tag/tools%2Fctrace%2F1.0.0) CLI tool that decodes raw trace captures into CSV output files utilizing the [OpenCSD Trace Decode Library](https://github.com/Linaro/OpenCSD).
- Includes updated pyOCD distribution ([pyOCD v0.46.0](https://github.com/pyocd/pyOCD/releases/tag/v0.46.0))
    - Adds support for SWO and Trace Buffer setup using configurations from [`*.cbuild-run.yml`](https://open-cmsis-pack.github.io/cmsis-toolbox/pyOCD-Debugger/#content-of-cbuild-runyml) with raw trace output to files or TCP servers.
    - Adds trace generation setup using configuration from [`*.ctrace-run.yml`](https://open-cmsis-pack.github.io/cmsis-toolbox/Experimental-Features/#file-structure-of-ctrace-runyml) with synchronization on resume.
    - Adds support for trace-related DFP debug description enhancements.
    - Adds `info` sub-command to display debug probe and target information.
    - Enhances `gdbserver` mode:
        - Extends support for SEGGER’s [RTT](https://www.segger.com/products/debug-probes/j-link/technology/about-real-time-transfer/) and [SystemView](https://www.segger.com/products/development-tools/systemview/) to configuration via [`*.cbuild-run.yml`](https://open-cmsis-pack.github.io/cmsis-toolbox/pyOCD-Debugger/#content-of-cbuild-runyml).
        - Support RTT channels association with STDIO, files or TCP servers.
        - Support SystemView recording to files, and live streaming to the SystemView application.
        - Keep trace, RTT, SystemView and semihosting working even without a connected GDB client.
        - Allow stepping and resuming over BKPT instructions.
        - Preserve breakpoint and watchpoint stop reasons when they coincide with debugger interrupts.
        - Improve connection, disconnection, and shutdown reliability.
        - Fixes handling of negative thread IDs from older GDB versions.
    - Adds udev rules for the following debug units on Linux:
        - Raspberry Pi Debug Probe (CMSIS-DAP)
        - Artery Technology CMSIS-DAP
        - Arduino UNO WiFi R4 CMSIS-DAP
    - Adds SLEEPING mode to pyOCD-internal target state handling.
    - Fixes pyOCD-internal DP and AP register cache handling which impacted reset debug sequences in DFPs.
    - Fixes hanging HID debug unit connection on Windows.
    - Fixes incorrect programming of DPv3 BASEPTR0 register.
- Includes arm-none-eabi-gdb distribution ([arm-none-eabi-gdb v15.3.1](https://artifacts.tools.arm.com/arm-none-eabi-gdb/15.3.1/)). See the [release notes](https://gitlab.arm.com/tooling/gnu-toolchains-for-arm/-/blob/releases/15.3.rel1/release_notes.md).
- Minimum extension versions required for CMSIS Debugger v1.10.0:
    - [Arm CMSIS Solution extension v1.72.0](https://marketplace.visualstudio.com/items?itemName=Arm.cmsis-csolution)
    - [CDT GDB Adapter extension v2.9.1](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.cdt-gdb-vscode)
    - [Memory Inspector v1.3.0](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.memory-inspector)
    - [Peripheral Inspector v1.10.0](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.peripheral-inspector)
    - [Serial Monitor v0.13.1](https://marketplace.visualstudio.com/items?itemName=ms-vscode.vscode-serial-monitor)
    - [RTOS Views v0.0.16](https://marketplace.visualstudio.com/items?itemName=mcu-debug.rtos-views)
- See [CMSIS Debugger 1.10.0 project board](https://github.com/orgs/Open-CMSIS-Pack/projects/21/views/13) for a full list
of enhancement requests and defects addressed in this release.

## 1.8.0

- Redesigns the [Component Viewer](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger?tab=readme-ov-file#component-viewer) and
[Core Peripherals](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger?tab=readme-ov-file#core-peripherals) views as tree tables for more intuitive interaction.
- Enhances the [Live Watch](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger?tab=readme-ov-file#trace-and-live-view) window with editable expression values and automatic highlighting when values change.
- The extension now preserves [view states](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger?tab=readme-ov-file#trace-and-live-view) across debug sessions and IDE restarts (such as whether periodic updates are enabled). Non-default values are stored under `vscode-cmsis-debugger.viewState` in the workspace settings (`.vscode/settings.json`).
- Includes updated pyOCD distribution ([pyOCD v0.45.1](https://github.com/pyocd/pyOCD/releases/tag/v0.45.1))
    - Extends CMSIS debug sequence support:
        - Adds support for `FlashEraseSetup` and `FlashProgramSetup` [sequences](https://open-cmsis-pack.github.io/Open-CMSIS-Pack-Spec/main/html/debug_description.html#default_sequences) to allow [selection of flash programming approach](https://open-cmsis-pack.github.io/Open-CMSIS-Pack-Spec/main/html/debug_description.html#flashAlgorithmSelection) at runtime (FLM algorithm vs debug sequences).
        - Adds support for `RunPythonScript` [debug access function](https://open-cmsis-pack.github.io/Open-CMSIS-Pack-Spec/main/html/debug_description.html#DebugFunctions) to run Python scripts from debug sequences.
        - Uses FLM algorithms for flash programming when [`<flashinfo>`](https://open-cmsis-pack.github.io/Open-CMSIS-Pack-Spec/main/html/pdsc_family_pg.html#element_flashinfo) is present but no flash programming debug sequences are defined.
    - Replaces the `telnet_*` session option names with `stdio_*`, reflecting that standard I/O is not limited to Telnet transport. `telnet_*` option names are kept as aliases for backwards compatibility.
    - Adds `file-out` and `file-in` options to the RTT channel setup to enable file-based input and output in non-interactive use cases.
    - Fixes support for CMSIS-DAP probes with an empty serial number.
    - Fixes support for [`<flashinfo>`](https://open-cmsis-pack.github.io/Open-CMSIS-Pack-Spec/main/html/pdsc_family_pg.html#element_flashinfo) subregions that span more than one defined [`<memory>`](https://open-cmsis-pack.github.io/Open-CMSIS-Pack-Spec/main/html/pdsc_family_pg.html#element_memory) region.
    - Suppresses disconnect errors while closing a session after flash programming.
- Includes updated arm-none-eabi-gdb distribution ([arm-none-eabi-gdb v15.2.1](https://artifacts.tools.arm.com/arm-none-eabi-gdb/15.2.1/)). See the [release notes](https://gitlab.arm.com/tooling/gnu-toolchains-for-arm/-/blob/releases/15.2.rel1/release_notes.md).
- Minimum extension versions required for CMSIS Debugger v1.8.0:
    - [Arm CMSIS Solution extension v1.70.0](https://marketplace.visualstudio.com/items?itemName=Arm.cmsis-csolution)
    - [CDT GDB Adapter extension v2.9.0](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.cdt-gdb-vscode)
    - [Memory Inspector v1.2.0](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.memory-inspector)
    - [Peripheral Inspector v1.9.2](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.peripheral-inspector)
    - [Serial Monitor v0.13.1](https://marketplace.visualstudio.com/items?itemName=ms-vscode.vscode-serial-monitor)
    - [RTOS Views v0.0.16](https://marketplace.visualstudio.com/items?itemName=mcu-debug.rtos-views)
- See [CMSIS Debugger 1.8.0 project board](https://github.com/orgs/Open-CMSIS-Pack/projects/21/views/12) for a full list
of enhancement requests and defects addressed in this release.

## 1.6.1

- Includes updated pyOCD distribution ([pyOCD v0.44.1](https://github.com/pyocd/pyOCD/releases/tag/v0.44.1))
    - Improves flash programming post-reset robustness.
    - Improves reset handling robustness for debug sequences.
    - Fixes error if additional access port is added to *.cbuild-run.yml [#972](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/972)
    - Fixes potential name clashes between default debug sequences and user-defined debug vars [#967](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/967)

## 1.6.0

- The extension now has a *pre-release channel* for early access to upcoming features.  
As part of this, the versioning scheme has changed: stable releases use even minor versions (starting with 1.6.0), while odd minor versions are reserved for pre-releases.
- Adds the [Core Peripherals](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger?tab=readme-ov-file#core-peripherals) view which gives insight into the programming of CPU specific core peripherals.
- Adds commands to enable/disable [CPU Time](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger?tab=readme-ov-file#cpu-time) updates.
- Fixes [Component Viewer](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger?tab=readme-ov-file#component-viewer) display and stability issues.
- Includes updated pyOCD distribution ([pyOCD v0.44.0](https://github.com/pyocd/pyOCD/releases/tag/v0.44.0))
    - Uses default debug sequences as defined in the
    [Open-CMSIS-Pack specification](https://open-cmsis-pack.github.io/Open-CMSIS-Pack-Spec/main/html/debug_description.html#autotoc_md2).
    - Adds missing sequence support for flash programming and holding hardware reset.
    - Changes strategy of programming multiple flash memories from multiple erase-program-verify sequences per flash memory to a single
    erase-program-verify sequence spanning all targeted flash memories.
    - Renames RTT channel mode `telnet` to `server`.
    - Adds Segger [SystemView](https://www.segger.com/products/development-tools/systemview/) server mode to support direct recording
    from pyOCD via IP (TCP/IP connection) for [`run`](https://open-cmsis-pack.github.io/cmsis-toolbox/pyOCD-Debugger/#command-line-invocation)
    subcommand.
    - Improves robustness and logging of [Segger RTT](https://www.segger.com/products/debug-probes/j-link/technology/about-real-time-transfer/)
    support.
- Also included in this extension release:
    - [arm-none-eabi-gdb v14.3.1](https://artifacts.tools.arm.com/arm-none-eabi-gdb/14.3.1/)
- Full list of required minimum versions for correct functionality of the CMSIS Debugger v1.6.0 release:
    - [Arm CMSIS Solution extension v1.66.0](https://marketplace.visualstudio.com/items?itemName=Arm.cmsis-csolution)
    - [CDT GDB Adapter extension v2.7.0](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.cdt-gdb-vscode)
    - [Memory Inspector v1.2.0](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.memory-inspector)
    - [Peripheral Inspector v1.9.0](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.peripheral-inspector)
    - [Serial Monitor v0.13.1](https://marketplace.visualstudio.com/items?itemName=ms-vscode.vscode-serial-monitor)
    - [RTOS Views v0.0.15](https://marketplace.visualstudio.com/items?itemName=mcu-debug.rtos-views)
- See [CMSIS Debugger 1.6.0 project board](https://github.com/orgs/Open-CMSIS-Pack/projects/21/views/10) for a full list
of enhancement requests and defects addressed in this release.

## 1.4.1

- Fixes debugger run control intermittently becoming unresponsive when [Component Viewer](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger?tab=readme-ov-file#component-viewer) is active.
- Includes updated pyOCD distribution ([pyOCD v0.43.1](https://github.com/pyocd/pyOCD/releases/tag/v0.43.1))
    - Fixes [Segger RTT](https://www.segger.com/products/debug-probes/j-link/technology/about-real-time-transfer/) control block detection for single-core devices.

## 1.4.0

- Adds the [Component Viewer](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger?tab=readme-ov-file#component-viewer) which shows detailed information to help analyze the operation of software components based on [CMSIS-View](https://arm-software.github.io/CMSIS-View/latest/cmp_viewer.html) descriptions.
- Includes updated pyOCD distribution ([pyOCD v0.43.0](https://github.com/pyocd/pyOCD/releases/tag/v0.43.0))
    - Adds [Segger RTT](https://www.segger.com/products/debug-probes/j-link/technology/about-real-time-transfer/) and [System View](https://www.segger.com/products/development-tools/systemview/) support for [`run`](https://open-cmsis-pack.github.io/cmsis-toolbox/pyOCD-Debugger/#command-line-invocation) subcommand to store event information to a file for post-processing and visualization. Configured via [`*.cbuild-run.yml`](https://open-cmsis-pack.github.io/cmsis-toolbox/YML-Input-Format/#debugger-for-pyocd).
- Also included in this extension release:
    - [arm-none-eabi-gdb v14.3.1](https://artifacts.tools.arm.com/arm-none-eabi-gdb/14.3.1/)
- Full list of required minimum versions for correct functionality of the CMSIS Debugger v1.4.0 solution:
    - [Arm CMSIS Solution extension v1.66.0](https://marketplace.visualstudio.com/items?itemName=Arm.cmsis-csolution)
    - [CDT GDB Adapter extension v2.6.0](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.cdt-gdb-vscode)
    - [Memory Inspector v1.2.0](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.memory-inspector)
    - [Peripheral Inspector v1.8.1](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.peripheral-inspector)
    - [Serial Monitor v0.13.1](https://marketplace.visualstudio.com/items?itemName=ms-vscode.vscode-serial-monitor)
    - [RTOS Views v0.0.14](https://marketplace.visualstudio.com/items?itemName=mcu-debug.rtos-views)
- See [CMSIS Debugger 1.4.0 project board](https://github.com/orgs/Open-CMSIS-Pack/projects/21/views/9) for a full list
of enhancement requests and defects addressed in this release.

## 1.3.0

- Enhanced [pyOCD](https://open-cmsis-pack.github.io/cmsis-toolbox/YML-Input-Format/#pyocd)
and [J-Link GDB Server](https://open-cmsis-pack.github.io/cmsis-toolbox/YML-Input-Format/#j-link-server) debug configurations for multi-core
debug, semihosting serial I/O via Telnet, and more.
- Includes updated pyOCD distribution ([pyOCD v0.42.0](https://github.com/pyocd/pyOCD/releases/tag/v0.42.0))
    - Adds [`run`](https://open-cmsis-pack.github.io/cmsis-toolbox/pyOCD-Debugger/#command-line-invocation) subcommand capable of running targets until a time limit or EOT (suited for CI/CD workflows), and of semihosting console output/input and SWV output.
    - Adds support for Cortex-M52 and Star-MC3 based devices ([@Liu-Gu](https://github.com/Liu-Gu)).
    - Improves [CMSIS-Toolbox Run and Debug Management](https://open-cmsis-pack.github.io/cmsis-toolbox/YML-CBuild-Format/#run-and-debug-management) support:
        - Port assignment logic for multi-core GDB server and telnet configurations.
        - STDIO routing for `console`, `telnet`, `file` and `off`. (Currently only supports STDIO output)
        - `connect` mode configuration.
        - `pre-reset` and `post-reset` type for load configurations.
        - Reworked priority of `*.cbuild-run.yml` settings to allow for example command line switches to override them.
        - Check for required files and request pack installation for missing ones. Also improves related error messages.
    - Improves Zephyr thread state definitions to match modern versions ([@mathieuchopstm](https://github.com/mathieuchopstm)).
    - Relaxes flash algorithm requirement to only have RO sections.
    - Fixes support for some HID-based CMSIS-DAP debug adapters.
    - Fixes path normalization inside CMSIS-Pack archives to support `..` in file paths ([@xoriath](https://github.com/xoriath)).
- Also included in this extension release:
    - [arm-none-eabi-gdb v14.3.1](https://artifacts.tools.arm.com/arm-none-eabi-gdb/14.3.1/)
- Full list of required minimum versions for correct functionality of the CMSIS Debugger v1.3.0 solution:
    - [Arm CMSIS Solution extension v1.64.0](https://marketplace.visualstudio.com/items?itemName=Arm.cmsis-csolution)
    - [CDT GDB Adapter extension v2.6.0](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.cdt-gdb-vscode)
    - [Memory Inspector v1.2.0](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.memory-inspector)
    - [Peripheral Inspector v1.8.1](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.peripheral-inspector)
    - [Serial Monitor v0.13.1](https://marketplace.visualstudio.com/items?itemName=ms-vscode.vscode-serial-monitor)
    - [RTOS Views v0.0.13](https://marketplace.visualstudio.com/items?itemName=mcu-debug.rtos-views)
- Refer to the [CMSIS Debugger 1.3.0 project board](https://github.com/orgs/Open-CMSIS-Pack/projects/21/views/8) for a full list
of enhancement requests and defects addressed in this release.

## 1.2.0

- Introduces the ability to access memory and calculate expression results while the target system is running.  
This enables periodic refreshes of the [CPU execution time](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger?tab=readme-ov-file#cpu-time), the
[Memory Inspector](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.memory-inspector), and the
[Peripheral Inspector](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.peripheral-inspector).
    - Supported for both pyOCD and J-Link GDB Server.
    - Correct functionality requires the following minimum versions
        - [Arm CMSIS Solution extension v1.62.0](https://marketplace.visualstudio.com/items?itemName=Arm.cmsis-csolution)
        - [CDT GDB Adapter extension v2.4.1](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.cdt-gdb-vscode)
        - [pyOCD v0.41.0](https://github.com/pyocd/pyOCD/releases/tag/v0.41.0) which is included in this extension
    - The feature is enabled by the `auxiliaryGdb` setting of the `gdbtarget` debug adapter type which is automatically added to launch configurations managed by the CMSIS Solution extension.
- Adds [Trace and Live View](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger?tab=readme-ov-file#trace-and-live-view) to host new views that allow updates while the target system is running.
- Adds the [Live Watch](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger?tab=readme-ov-file#trace-and-live-view) which allows to watch results of expressions while the target is running.
- Use with the mcu-debug [RTOS Views](https://marketplace.visualstudio.com/items?itemName=mcu-debug.rtos-views) extension v0.0.12 which comes with views for a wide range of real-time operating systems, such as FreeRTOS, Zephyr, embOS, and Keil RTX5. This complements the RTOS awareness in the Call Stack window. Separate extension installation required.
- Includes updated pyOCD distribution (v0.41.0)
    - Adds support for STLINK-V3PWR debug probe.
    - Allows multiple GDB connections to same TCP/IP port ([#160](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/160)).
    - Fixes [#598](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/598): RTOS support for Zephyr not working for GDB server.
    - Fixes [#386](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/386): "Erase device" command fails on ST multi-core devices.
    - Fixes [#520](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/520): Alif E7 HE core doesn't start after programming.
    - Performs a hardware reset (nSRST) after flashing to ensure a clean post-load state.
    - Removes implicit resets between loading multiple application files.
    - Sets Reset Catch on all cores when performing primary-core reset before flashing.
    - Refines debug sequence error handling and breakpoint management across resets.
    - Updates ResetType API for clearer reset type selection (for example when using `monitor reset` command)
    - Adds missing secure/non-secure core registers (`CONTROL`, `FAULTMASK`, `BASEPRI`, and `PRIMASK`).
- Also included in this extension release:
    - [arm-none-eabi-gdb v14.3.1](https://artifacts.tools.arm.com/arm-none-eabi-gdb/14.3.1/)

## 1.1.0

- Implements [#443](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/443): Show CPU execution time (from connection start and between breakpoints).
- Fixes [#159](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/159): Documentation updates - GDB sets off assertion when debugging with NUCLEO-F746ZG.
- Fixes [#374](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/374): Documentation updates - Disassembly view interleaved with source code.
- Fixes [#439](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/439): Peripheral Inspector receives wrong SVD file path for secondary core of a multi-core connection.
- Updates included pyOCD distribution to v0.39.0
    - Set debugger protocol based on information from `*.cbuild-run.yml` file.
    - Fixes [#370](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/370):
        - Improve error messages for JTAG/SWD protocol errors.
        - Improve handling of attaching probe while pyOCD is waiting.
    - Fixes [#435](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/435): Increase number of transfer retries after WAIT response.
    - Fixes [#461](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/461): Unable to use GD-Link programmer in version 1.0.0. Fixes support for USB HID based probes without serial number.
    - Fixes [#472](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/472): Stop pyOCD if `*.cbuild-run.yml` file is missing.
    - Fixes [#473](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/473): Show warning when packs required by `*.cbuild-run.yml` file are missing.
    - Fixes [#504](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/504): pyOCD should extract file type from `*.cbuild-run.yml` descriptions.
    - Fixes semihosting support: Fix read when no data is available.

## 1.0.0

- Removes `Preview` status from extension.
- Fixes [#407](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/407): Warning pops up when using an absolute path in the launch config.
- Fixes [#428](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/428): `PERIPHERALS` view not shown when attaching to a running debug session.
- Implements [#357](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/357): Create extension variant for Windows on Arm (WoA).
- Updates included pyOCD distribution to v0.38.0
    - Implements [#313](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/313): Add CoreSight AP specific CSW handling for AHB-AP, AXI-AP, APB-AP.
    - Cortex-M: configure AP for cacheable access when cache is present.
    - Add support for SW breakpoints when cache is present.
    - Add more debug logging information for cbuild-run targets.
    - Fixes [#108](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/108): Flash algorithms - Relax memory layout rules and add RAM alignment and minimum stack size checking.
    - Fixes [#382](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/382): CMSIS-DAP probe: fix macOS HID read/write.
    - Fixes [#387](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/387): cbuild-run: use cbuild-run.yml parent folder as working directory for relative paths.
    - Fixes: Flash region builder - remove flash algorithm page size adjustment.

## 0.5.0

- **IMPORTANT**: This release updates the [license](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/blob/main/LICENSE) for the CMSIS Debugger extension from `Apache License 2.0` to `Apache License 2.0 and GNU General Public License v3.0 or later`.
- Adds [`arm-none-eabi-gdb` v14.3.1](https://artifacts.tools.arm.com/arm-none-eabi-gdb/14.3.1/) to CMSIS Debugger extension pack. This removes
the need to install the `GCC compiler for ARM CPUs` for a workspace using the
`Arm Tools Environment Manager` extension.
- Updates outdated documentation links in Change Log.

## 0.4.0

- Removes pseudo debugger types `cmsis-debug-pyocd` and `cmsis-debug-jlink`.
CMSIS debug launch configurations and tasks are managed by
[Arm CMSIS Solution extension](https://marketplace.visualstudio.com/items?itemName=Arm.cmsis-csolution)
since v1.54.0.  
If you need to manually set up a `gdbtarget` connection, then refer to
[CDT GDB Adapter extension](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.cdt-gdb-vscode).
- Updates [documentation](https://marketplace.visualstudio.com/items?itemName=Arm.vscode-cmsis-debugger).
- Updates included pyOCD distribution to v0.37.0.

## 0.3.1

- Fixed image links in [README](https://marketplace.visualstudio.com/items?itemName=Arm.vscode-cmsis-debugger).

## 0.3.0

- Switches away from `pre-release` distribution channel. Extension remains at `preview` status.
- Includes Microsoft® [`Serial Monitor`](https://marketplace.visualstudio.com/items?itemName=ms-vscode.vscode-serial-monitor)
in extension pack.
- Updates [README](https://marketplace.visualstudio.com/items?itemName=Arm.vscode-cmsis-debugger) with usage documentation.
- Updates included pyOCD distribution
    - Improves robustness of debug sequence execution.
    - Updates behavior when `cbuild-run` target clashes with an internally registered target, to overwrite.
    - Sets debugger clock based on the `debugger` node in `*.cbuilld-run.yml` file.

## 0.2.0

- **Important**: This release requires
[CMSIS-Toolbox v2.9.0](https://github.com/Open-CMSIS-Pack/cmsis-toolbox/releases/tag/2.9.0)
to function correctly. Update your workspace's `vcpkg-configuration.json` file accordingly.
- Updates [documentation](https://marketplace.visualstudio.com/items?itemName=Arm.vscode-cmsis-debugger).
- Implements [#238](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/238): Support
[`*.cbuild-run.yml`](https://open-cmsis-pack.github.io/cmsis-toolbox/YML-CBuild-Format/#file-structure-of-cbuild-runyml)
file changes in CMSIS-Toolbox v2.9.0.
- Updates included pyOCD distribution
    - Updates `*.cbuild-run.yml` support to changes in CMSIS-Toolbox 2.9.0.
    - Implements [#208](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/208):
    `--cbuild-run` target support in pyOCD subcommands.
    - Implements [#241](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/241):
    Use default values for CMSIS_PACK_ROOT if variable is not explicitly set.

## 0.1.1

- Fixes [#153](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/153): PATH variable in terminal sometimes
loses modifications from other extensions.
- Fixes [#155](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/155): Go-to-main in `initCommands` of the
`launch.json` leaves behind the breakpoint.
- Partially implements [#96](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/96): Enable Peripheral
Inspector.
    - Extracts first SVD file path found in `*.cbuild-run.yml` debug configuration file to automatically set up
  Peripheral Inspector.
- Adds initial version of extension [documentation](https://marketplace.visualstudio.com/items?itemName=Arm.vscode-cmsis-debugger).
- Updates included pyOCD distribution
    - Fixes [#133](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/133): Adds default memory map for
    Cortex-M devices.
    - Improves memory map creation and flash algorithms sorting.
    - Selects current processor core (for example used for flash programming) based on active gdb server connection.

## 0.1.0

- Updates included pyOCD distribution
    - Fixes [#92](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/92): `monitor reset halt` command
    fails for LPCXpresso55S69 if using CMSIS-Pack support in pyOCD.
    - Fixes [#93](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/93): Download to LPC55S69 flash with
    GDB and pyOCD ends in errors.
    - Fixes [#94](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/94): Cannot connect to
    NXP FRDM-K32L3A6 with pyOCD.
    - Fixes support for `<memory>` elements from CMSIS PDSC files.
    - Fixes progress bar output during program download.
    - Fixes handling of `__ap` variable in debug sequences.
    - Improves connection robustness and DP sticky error bits handling for temporary target communication losses and
    `__errorcontrol` usage (CMSIS debug descriptions). For example in reset scenarios.
    - Updates CMSIS-DAP probe detection (filters out Cypress KitProg3 bridge).
    - Extends and improves support for `*.cbuild-run.yml` debug configuration files.

## 0.0.3

- Fixes [#84](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/84): Cannot use cbuild-run files with
pyOCD without CMSIS_PACK_ROOT environment variable.
- Implements [#83](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/83): Make built-in pyOCD available
in VS Code terminals.
    - Note that there is a known issue with a pyOCD installation in Python virtual environments taking precedence over
    the built-in pyOCD variant.
- Updates included pyOCD distribution
    - Fixes [#91](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/91): "Zephyr kernel detected" warning
    in shipped pyOCD.
    - Fixes [#100](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/100): [macOS] - Cannot connect with
    pyOCD and ULINKplus. Fixes missing `libusb` for macOS.
    - Fixes [#126](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/126): Flash programming fails on
    devices where the flash memory's erased value is 0x00. Initializes XPSR register before executing flash algorithm
    function.
    - Fixes [#127](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/127): CoreSight root component
    discovery fails. Fixes how to address APv2.
    - Fixes [#128](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/128): Programming fails on LPC55S69
    when device is erased. Debugger no longer reads back programmed flash memory if `Verify` function is
    provided by flash algorithm.
    - Fixes [#131](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/131):
    AP access failure due to invalid security flags (SPROT).
    - Extends support for `*.cbuild-run.yml` debug configuration files.

## 0.0.2

- Removes [Arm Tools Environment Manager](https://marketplace.visualstudio.com/items?itemName=Arm.environment-manager)
from extension pack. Instead, README lists it as one of the recommended extensions to use with the Arm CMSIS Debugger.
- Fixes use of `${workspace}` to `${workspaceFolder}` in default debug configurations.
- Reduces and aligns default `initCommands` lists for pseudo debugger types `cmsis-debug-pyocd`
and `cmsis-debug-jlink`.
- Implements [#69](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/issues/69): Bring Debug Console to
front during connection.

## 0.0.1

- Initial release of extension pack on GitHub.
- Adds pseudo debugger types `cmsis-debug-pyocd` and `cmsis-debug-jlink`.
- Adds debug configuration providers for debugger type `gdbtarget` to resolve settings for pyOCD and Segger J-Link
GDB server connections.
- Contributes setting `cmsis`.`cbuildRunFile` to all debugger types (`*` debugger type).
