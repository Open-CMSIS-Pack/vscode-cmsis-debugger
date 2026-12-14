[![License Apache-2.0 AND GPL-3.0-or-later](https://img.shields.io/badge/License-Apache--2.0%20AND%20GPL--3.0--or--later-green?label=LICENSE)](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/blob/main/LICENSE)
[![Maintainability](https://qlty.sh/badges/2170b449-4b4b-43e8-8bba-18665ed21a08/maintainability.png)](https://qlty.sh/gh/Open-CMSIS-Pack/projects/vscode-cmsis-debugger)
[![Test Coverage](https://qlty.sh/badges/2170b449-4b4b-43e8-8bba-18665ed21a08/coverage.png)](https://qlty.sh/gh/Open-CMSIS-Pack/projects/vscode-cmsis-debugger)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/badge)](https://securityscorecards.dev/viewer/?uri=github.com/Open-CMSIS-Pack/vscode-cmsis-debugger)
[![CI Build and Test](https://img.shields.io/github/actions/workflow/status/Open-CMSIS-Pack/vscode-cmsis-debugger/ci.yml?logo=arm&logoColor=0091bd&label=CI%20Build%20and%20Test)](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/actions/workflows/ci.yml?query=branch:main)
[![Nightly Build and Test](https://img.shields.io/github/actions/workflow/status/Open-CMSIS-Pack/vscode-cmsis-debugger/nightly.yml?logo=arm&logoColor=0091bd&label=Nightly%20Build%20and%20Test)](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/actions/workflows/nightly.yml?query=branch:main)
[![Markdown Lint](https://img.shields.io/github/actions/workflow/status/Open-CMSIS-Pack/vscode-cmsis-debugger/markdown.yml?logo=arm&logoColor=0091bd&label=Markdown%20Lint)](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/actions/workflows/markdown.yml?query=branch:main)
[![CodeQL Analysis](https://img.shields.io/github/actions/workflow/status/Open-CMSIS-Pack/vscode-cmsis-debugger/codeql.yml?logo=arm&logoColor=0091bd&label=CodeQL%20Analysis)](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/actions/workflows/codeql.yml?query=branch:main)
[![Dependency Review](https://img.shields.io/github/actions/workflow/status/Open-CMSIS-Pack/vscode-cmsis-debugger/dependency-review.yml?logo=arm&logoColor=0091bd&label=Dependency%20Review)](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/actions/workflows/dependency-review.yml?query=branch:main)

# Arm CMSIS Debugger

The Arm® CMSIS Debugger extension pack is a comprehensive debug platform for Arm Cortex-M processor-based devices that uses the GDB/MI protocol.

- Supports single and [multi-core](#multi-core-debug) processor systems.
- Built-in RTOS kernel support for FreeRTOS, RTX, ThreadX, and Zephyr.
- Wide debug adapter support for CMSIS-DAP (ULink, MCULink, NuLink, etc.), JLink, and ST-Link.
- Can be combined with other VS Code debug extensions, such as those for Linux application debugging.

The Arm CMSIS Debugger includes [pyOCD](https://pyocd.io/) for target connection and Flash download, [GNU GDB](https://www.sourceware.org/gdb/documentation/) for core debug features, and adds these VS Code extensions:

- [CDT™ GDB Debug Adapter Extension](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.cdt-gdb-vscode) for starting applications (_launch_) or connecting to running systems (_attach_).
- [Memory Inspector](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.memory-inspector) provides a powerful and configurable memory viewer.
- [Peripheral Inspector](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.peripheral-inspector) provides a structured view to device peripheral registers during debugging.
- [Serial Monitor](https://marketplace.visualstudio.com/items?itemName=ms-vscode.vscode-serial-monitor) to view output from and send messages to serial (UART) or TCP ports.

For RTOS awareness, we recommend installing this extension manually:

- [RTOS Views](https://marketplace.visualstudio.com/items?itemName=mcu-debug.rtos-views) provides insights into resources of popular RTOS implementations at runtime.

This extension is [free to use](https://marketplace.visualstudio.com/items/Arm.vscode-cmsis-debugger/license) and you can install it individually or as part of the [Arm Keil® Studio pack](https://marketplace.visualstudio.com/items?itemName=Arm.keil-studio-pack). For optimum debugger experience, use it with extensions from Arm (included in the Arm Keil Studio pack) and from other parties:

- [Arm CMSIS Solution](https://marketplace.visualstudio.com/items?itemName=Arm.cmsis-csolution) a user interface for _csolution projects_ that simplifies the [Run and Debug configuration](https://mdk-packs.github.io/vscode-cmsis-solution-docs/debug.html#configure-run-and-debug).
- [Arm Tools Environment Manager](https://marketplace.visualstudio.com/items?itemName=Arm.environment-manager) installs tools (compiler, simulation models, and utilities) for software development.
- [RTOS Views](https://marketplace.visualstudio.com/items?itemName=mcu-debug.rtos-views) provides insights into resources of popular RTOS implementations at runtime.

## Debugger Configuration

VS Code uses the file `.vscode/launch.json` to configure target-specific debug parameters such as project files, device, and debug adapter. The Arm CMSIS Solution automatically generates this file based on the _csolution project_ with all [required settings](https://mdk-packs.github.io/vscode-cmsis-solution-docs/debug.html#configure-run-and-debug), streamlining this setup. It provides both _launch_ and _attach_ configurations; for a multi-processor system, each core gets an _attach_ configuration, while the start core also gets a _launch_ configuration.

To start debugging, the CMSIS Solution offers action buttons and menu commands.

![CMSIS-View - action buttons](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/cmsis-view-actions.png)

- **Load & Debug application** starts the CMSIS Debugger with _launch_ configuration.
- **Load & Run application** starts program execution and the GDB server; use then _attach_ configurations to connect to the running system.
- **Target Information** (...) shows the available debugger adapters.

## Debugger User Interface

Many features of the CMSIS Debugger extension are exposed in the **Run and Debug** view of VS Code.

1. **Start debugging** selects a configuration: _launch_ to start download/debug, _attach_ to connect with a running system.
2. [**Debug Toolbar**](#debug-toolbar) has buttons for the most common debugging actions that control execution.
3. The [**Trace and Live View**](#trace-and-live-view) shows the [**LIVE WATCH**](#live-watch) window.
4. **Debug Statusbar** shows the time spent running the application.
5. The [**Debug Console**](#debug-console) can be used to interact with the debugger on the command line.

![Run and Debug view](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/RunAndDebugView.png)

Most editor features are available during debugging. For example, developers can use Find and edit source code to correct program errors.

The **Run and Debug** view provides:

- [**VARIABLES**](#variables) section, which includes local function variables and CPU register values.
- [**WATCH**](#watch) section, which allows viewing user-defined expressions, for example, variable values.
- [**CALL STACK**](#call-stack) section that shows active RTOS threads along with the call stack.
- [**BREAKPOINTS**](#breakpoints) section for managing stop points in application execution to inspect the state.

> &#128204; **TIP**
>
> Click on a _line number badge_ to navigate to the source code line.

Other debugger specific views or features:

- [**CPU Time**](#cpu-time) shows execution timing and statistics of the past five breakpoints.
- [**Live Watch**](#trace-and-live-view) offers run-time viewing of user-defined expressions, for example, variable
  values.
- [**Component Viewer**](#component-viewer) shows detailed information to help analyze the operation of software
  components.
- [**Core Peripherals**](#core-peripherals) view gives insight into the programming of CPU specific core peripherals.
- [**Peripherals**](#peripherals) show the device peripheral registers and allow changing their values.
- [**Memory Inspector**](#memory-inspector) provides a powerful and configurable memory viewer.
- [**Disassembly**](#disassembly) shows assembly instructions and supports run control, for example with stepping and
  breakpoints.
- [**Debug Console**](#debug-console) lists debug output messages and allows entering expressions or GDB commands.
- [**Serial Monitor**](#serial-monitor) uses serial or TCP communication to interact with application I/O functions
  (`printf`, `getc`, etc.).
- [**Multi-Core Debug**](#multi-core-debug) to view and control several processors in a device.

### Target interaction while running

Depending on the debug view and the debug probe used, target interaction with a Cortex-M CPU may or may not possible
while running. The following table shows target interaction capabilities while running (with J-Link GDB server or using
pyOCD):

| View | Read | Edit |
| ------ | ------ | ------ |
| [**Memory Inspector**](#memory-inspector) | &#9989; | &#9989; |
| [**Peripherals**](#peripherals) | &#9989; | &#9989; |
| [**Live Watch**](#trace-and-live-view) | &#9989; | &#10060; |
| [**Component Viewer**](#component-viewer) | &#9989; | &#10060; |
| [**Core Peripherals**](#core-peripherals) | &#9989; | &#10060; |
| [**VARIABLES**](#variables) | &#10060; | &#10060; |
| [**WATCH**](#watch) | &#10060; | &#10060; |
| [**CALL STACK**](#call-stack) | &#10060; | &#10060; |

### Number formats

Expressions can be represented in different number formats. The debuggers default format is `natural`. If you wish to
change the radix, there are multiple ways to do so:

- To change it globally, right-click for example in an editor window and select **Set Global Output Radix to ...**.
  This allows you to switch the global radix between `decimal` and `hexadecimal`.
- To change the radix of a single expression, you can edit it for example in the
  [**Live Watch**](#trace-and-live-view) or [**WATCH**](#watch) view. Then, add a "`,`"
  to the expression, directly followed by one of these format specifiers (make sure no space is between the `,` and the
  format specifier):

| Specifier | Format |
| ----------- | -------- |
| `x` | `hexadecimal` |
| `d` | `decimal` |
| `o` | `octal` |
| `t` or `b` | `binary` |
| `z` | `zero-hexadecimal` (includes leading zeros) |

- You can also use this syntax in the [**DEBUG CONSOLE**](#debug-console).

#### Examples

```txt
counter,d
value,o
number,t
```

### Debug toolbar

During debugging, the **Debug toolbar** contains actions to control the flow of the debug session, such as stepping through code, pausing execution, and stopping the debug session.

![Debug toolbar](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/debug-toolbar.png)

| Action | Description |
| -------- | ------------- |
| Continue/Pause | **Continue**: Resume normal program execution (up to the next breakpoint).<br>**Pause**: Inspect code executing at the current location. |
| Step Over | Execute the next statement as a single command without inspecting or following its component steps. |
| Step Into | Enter the next statement to follow its execution line-by-line. |
| Step Out | When inside a function, return to the earlier execution context by completing remaining lines of the current method as though it were a single command. |
| Restart | Terminate the current program execution and start debugging again using the current run configuration. |
| Stop/Disconnect | **Stop**: Terminate the current debug session.<br>**Disconnect:** Detach debugger from a core without changing the execution status (running/pause). |
| Debug Session | For multi-core devices, the list of active debug sessions and switch between them. |
| Reset Target | Reset the target device. |

### VARIABLES

During debugging, you can inspect variables, expressions, and registers in the **VARIABLES** section of the **Run and Debug view** or by hovering over a variable or expression in the source code editor. Variable values and expressions are evaluated in the context of the selected stack frame in the [**CALL STACK**](#call-stack) section. In the case of multi-core, the content is relative to the active debug session.

![VARIABLES section](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/VARIABLES-section.png)

To change the value of a variable during the debugging session, right-click on the variable in the **VARIABLES** section and select **Set Value**.

You can use the **Copy Value action** to copy the variable's value, or the **Copy as Expression action** to copy an
expression to access the variable. You can then use this expression in the [**WATCH**](#watch) section.

To filter variables by their name or value, use the Alt/Opt + Ctrl/Cmd + F keyboard shortcut while the focus is on the
**VARIABLES section**, and type a search term.

![Searching in VARIABLES section](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/search-VARIABLES.png)

### WATCH

Variables and expressions can also be evaluated and watched in the WATCH section.
You can use the Copy Value action to copy the variable's value, or the Copy as Expression action to copy an expression to access the variable. You can then use this expression in the WATCH section.

![WATCH section](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/WATCH-section.png)

### CALL STACK

The **CALL STACK** section shows the function call tree that is currently on the stack. Threads are shown for applications
that use an RTOS. Each function call is associated to its location and when source code is available a _line number badge_ is shown. A click on this badge navigates to source file location.

The window content is updated whenever program execution stops.

![CALL STACK section](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/call-stack-section.png)

### BREAKPOINTS

A breakpoint pauses the code execution at a specific point, so you can inspect the state of your
application at that point. There are several breakpoint types.

#### Setting breakpoints

To set or unset a breakpoint, click on the editor margin or use **F9** on the current line.

- Breakpoints in the editor margin are normally shown as red-filled circles.
- Disabled breakpoints have a filled grey circle.
- When a debugging session starts, breakpoints that can't be registered with the debugger change to a grey hollow
circle. The same might happen if the source is edited while a debug session without live-edit support is running.

![Breakpoint in the editor margin](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/bkpt-in-editor-margin.png)

For more control of breakpoints, use the **BREAKPOINTS** section that lists and manages all breakpoints.

![BREAKPOINTS section](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/breakpoints-section.png)

> &#128221; **Note:**
>
> You can set breakpoints anytime during your debug session. However, when setting a breakpoint while running an
> application, the target stops for a short period of time.

#### Breakpoint types

Apart from the code breakpoint, there are other breakpoint types to satisfy specific use cases.

##### Function breakpoints

Instead of placing breakpoints directly in source code, a debugger can support creating breakpoints by specifying
a function name. This is useful in situations where the source is not available but a function name is known.

To create a function breakpoint, select the + button in the **BREAKPOINTS section** header and enter the function
name. Function breakpoints are shown with a red triangle in the **BREAKPOINTS section**.

##### Conditional breakpoints

Set breakpoint conditions based on expressions, hit counts, or a combination of both.

- Expression condition: The breakpoint is hit whenever the expression evaluates to true.
- Hit count: The hit count controls how many times a breakpoint needs to be hit before it interrupts execution.
- Wait for breakpoint: The breakpoint is activated when another breakpoint is hit ([triggered breakpoint](#triggered-breakpoints)).

To add a conditional breakpoint:

- Create a conditional breakpoint

    - Right-click in the editor margin and select Add Conditional Breakpoint.
    - Use the Add Conditional Breakpoint command in the Command Palette (⇧⌘P).

- Choose the type of condition you want to set (expression, hit count, or wait for a breakpoint).

![Creating a conditional breakpoint](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/conditional-bkpt.gif)

To add a condition to an existing breakpoint:

- Edit an existing breakpoint

    - Right-click on the breakpoint in the editor margin and select Edit Breakpoint.
    - Select the pencil icon next for an existing breakpoint in the **BREAKPOINTS section** of the **Run and Debug view**.

- Edit the condition (expression, hit count, or wait for breakpoint).

> &#128221; **Note:**
>
> For checking the the breakpoint condition, the target is halted for a short period of time.

##### Data breakpoints

Data breakpoints can be set from the context menu of a variable in the **WATCH section**. The Break on Value
Change/Read/Access commands add a data breakpoint that is hit when the value of the underlying variable changes/is
read/is accessed. Data breakpoints are shown with a red hexagon in the **BREAKPOINTS section** and the type of
breakpoint is shown (Write/Read/Access).

![Creating a data breakpoint](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/data-breakpoints.gif)

> &#128221; **Note:**
>
> When hitting a data breakpoint, the program execution does not stop exactly on that line of code. Depending on the
> underlying CPU architecture, stopping can be delayed by up to 5 cycles. Use the
> [Call Stack](#call-stack) view to determine what caused the execution to stop.

##### Triggered breakpoints

A triggered breakpoint is type of conditional breakpoint that is enabled once another breakpoint is hit. They can
be useful when diagnosing failure cases in code that happen only after a certain precondition.

Triggered breakpoints can be set by right-clicking on the glyph margin, selecting **Add Triggered Breakpoint**, and
then, choose which other breakpoint enables the breakpoint.

![Creating a triggered breakpoint](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/triggered-bkpt.gif)

<!--
##### Inline breakpoints

Inline breakpoints are only hit when the execution reaches the column associated with the inline breakpoint.
This is useful when debugging minified code, which contains multiple statements in a single line.

An inline breakpoint can be set using **Shift + F9** or through the context menu during a debug session.
Inline breakpoints are shown inline in the editor.

Inline breakpoints can also have conditions. Editing multiple breakpoints on a line is possible through the
context menu in the editor's left margin.
-->

##### Logpoints

A logpoint pauses the program execution for a short period of time, sends a message to the debug console, and then
continues with the application. Logpoints can help you save time by not having to add or remove logging statements in
your code.

A logpoint is represented by a diamond-shaped icon. Log messages are plain text, but can also include expressions to be
evaluated within curly braces (`{}`).

To add a logpoint, right-click in the editor left margin and select Add Logpoint, or use the
**Debug: Add Logpoint...** command in the Command Palette (**Ctrl/Cmd + Shift + p**).

![Creating a logpoint](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/create-logpoint.gif)

Just like regular breakpoints, logpoints can be enabled or disabled and can also be controlled by a condition
and/or hit count.

### CPU Time

Most Arm Cortex-M processors (except Cortex-M0/M0+/M23) include a `DWT->CYCCNT` register that counts CPU states. In combination with the CMSIS variable [`SystemCoreClock`](https://arm-software.github.io/CMSIS_6/latest/Core/group__system__init__gr.html) the CMSIS Debugger calculates execution time and displays it along with the selected processor core in the CPU Time Status bar.  A click on the CPU Time Status bar opens the related [VS Code command palette](https://code.visualstudio.com/docs/getstarted/userinterface#_command-palette).

| Command        | Description                                                                |
| -------------- | -------------------------------------------------------------------------- |
| CPU Time       | Print CPU execution time and history of past program stops.                |
| Reset CPU Time | Reset CPU execution time and history. Set new reference time (zero point). |

![CPU Time](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/CPU_Time.png)

> 📝 **Notes:**
>
> - The first program stop (typically at function `main`) is the initial reference time (zero point).
> - `DWT->CYCCNT` is a 32-bit register incremented with [`SystemCoreClock`](https://arm-software.github.io/CMSIS_6/latest/Core/group__system__init__gr.html) frequency. The time calculation copes with one overflow between program stops. Multiple overflows between program stops deliver wrong time information.
> - Each processor in a multi-processor system has and independent `DWT->CYCCNT` register.

### Trace and Live view

The **Trace and Live View**
![Trace and Live view](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/TraceLiveView.png)
(available from the VS Code Activity Bar) currently contains the [**LIVE WATCH**](#live-watch), the
[**COMPONENT VIEWER**](#component-viewer), and the [**CORE PERIPHERALS**](#core-peripherals) views.

[Component Viewer](#component-viewer) and [Core Peripherals](#core-peripherals) restore filters, pins, expanded branches, periodic updates and table layout for each CMSIS target and processor. The debugger saves confirmed changes in `.cmsis/<solution>+<target-type>/component-view-state.json` beside the owning solution file. Switching between active debug sessions restores each session's own view.

CPU Time and Live Watch store their settings per debug configuration in the `vscode-cmsis-debugger.viewState` workspace setting. Older workspace entries for Component Viewer and Core Peripherals supply the initial filter and periodic-update preference for a new target entry. Run **CMSIS Debugger: Reset All Dynamic View States** from the Command Palette to clear the saved state.

#### LIVE WATCH

You can add expressions to this view that are updated while the application is running on your target by:

1. Pressing the `+` sign and entering an expression.
2. Using the context menu item **Add to Live Watch** in the editor or the the **Run and Debug** view.

![Displaying a variable in the LIVE WATCH](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main//images/lw-counter.gif)

> 📝 **Notes:**
>
> Live Watch may stop updating when the processor enters a low-power state, for example after executing `WFI`, because
> some devices make SRAM inaccessible to the debugger while sleeping. If continuous updates are required, configure the
> application to avoid sleep states while debugging. This is particularly relevant for RTOS applications such as
> Zephyr, which typically execute `WFI` from the idle thread.

#### COMPONENT VIEWER

This view shows detailed information to help analyze the operation of software components. The required
infrastructure can be easily added to user applications.

Refer to the [Component Viewer documentation](https://arm-software.github.io/CMSIS-View/latest/cmp_viewer.html) for
detailed advice on how to show information from user software using an SCVD file.

The Component Viewer shows information about:

- Information from software components that is provided in memory for example by static variables or structures.
- Objects that are addressed by handles or dynamic arrays.

![Showing software component properties in the COMPONENT VIEWER](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/component-viewer.png)

The **Component Viewer toolbar** offers the following action buttons:

![Component Viewer Buttons](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/comp-viewer-buttons.png)

| Button | Description |
| -------- | ------------- |
| Filter | Filter the displayed components and their entries |
| Clear Filter | Remove component filtering |
| Disable Periodic Update | Components are not updated while the target is running |
| Expand All | Show all components at once |
| Collapse All | Only show  top-level component name |

The **Disable Periodic Update** button stops updates for all components. If you wish to lock a single component, use
the component's ![Lock Component Display](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/comp-view-lock-comp.png) button to disable periodic updates.

#### CORE PERIPHERALS

The **CORE PERIPHERALS** view gives insight into the programming of CPU specific core peripherals.

The Core Peripherals view shows information about the following components if implemented by the CPU:

- Memory Protection Unit
- Nested Vectored Interrupt Controller
- System Config and Control
- System Tick Timer
- Fault Reports

![Showing core peripheral contents in the COMPONENT PERIPHERALS view](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/core-peripherals.png)

#### Trace Generation

CMSIS Debugger supports capturing [trace](#using-trace) information from Cortex-M processors using Serial Wire Output
(SWO). You can configure which trace information the processor generates, capture the resulting trace without stopping
program execution, and inspect the decoded trace data directly in Visual Studio Code.

![Trace Generation](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/trace-generation.png)

In the debug toolbar, use the
![Show captured trace](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/trace-show-captured.png)
button to open the generated `.csv` trace file in the [**Trace Data** view](#review-captured-trace-data).

For further details on how to configure and inspect trace, refer to [Using trace](#using-trace).

### PERIPHERALS

The **PERIPHERALS** view shows the device peripheral registers and allows to change their values. It uses the CMSIS-SVD files that are provided by silicon vendors and distributed as part of the CMSIS Device Family Packs (DFP).

![Peripheral Inspector](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/peripheral-inspector.png)

For more information, refer to the
[Peripheral Inspector GitHub repository](https://github.com/eclipse-cdt-cloud/vscode-peripheral-inspector).

### Memory Inspector

The **Memory Inspector** provides a powerful and configurable memory viewer that features:

- Configurable Memory Display: Shows memory data with various display options.
- Address Navigation: Easily jump to and scroll through memory addresses.
- Variable Highlights: Colors memory ranges for variables.
- Multiple Memory Formats: Shows memory data on hover in multiple formats.
- Edit Memory: Allows in-place memory editing if the debug adapter supports the WriteMemoryRequest.
- Memory Management: Enables saving and restoring memory data for specific address ranges (Intel Hex format).
- Customized Views: Create and customize as many memory views as you need.
- Lock Views: Keep views static, unaffected by updates from the debug session.
- Periodic Refresh: Automatically refresh the memory data.
- Multiple Debug Sessions: Switch between multiple debug sessions using a dropdown in the memory view.

![Memory Inspector](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/memory-inspector.png)

For more information, refer to the
[Memory Inspector GitHub repository](https://github.com/eclipse-cdt-cloud/vscode-memory-inspector).

### Disassembly

The command **Open Disassembly View** (available from [command palette](https://code.visualstudio.com/docs/getstarted/userinterface#_command-palette) or context menus) shows the assembler instructions of the program intermixed with the source code. Using this view allows single stepping or managing breakpoints at the CPU instruction level.

![Disassembly View](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/disassembly-view.png)

> &#128221; **Note:**
>
> - Enable the [VS Code setting](https://code.visualstudio.com/docs/configure/settings) **Features > Debug > Disassembly View: Show Source Code** to show assembler instructions interleaved with source code.

### RTOS Views

For RTOS awareness, the [RTOS Views](https://marketplace.visualstudio.com/items?itemName=mcu-debug.rtos-views)
extension needs to be added to VS Code. This extension supports a wide range of real-time operating systems, such as
FreeRTOS, Zephyr, embOS, and Keil RTX5.

![RTOS Views with FreeRTOS](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/rtos-views.png)

> &#128221; **Note:**
>
> - This is not a live view. It only gets updated when the program execution is stopped.
> - To enable the view, you need to go to the debug view and press Ctrl/Cmd - Shift - P. Select
>   **RTOS Views: Toggle RTOS Panel**. Afterwards, start your debug session.
> - The view is located in the Terminal panel at the bottom and is called **XRTOS**.
> - If it does not show values after entering a debug session and running the application, press Ctrl/Cmd - Shift - P
>   again and select **RTOS Views: Refresh**.

### Debug Console

The **Debug Console** enables viewing and interacting with the output of your code running in the debugger.
Expressions can
be evaluated with the **Debug Console REPL** (Read-Eval-Print Loop) feature.

With the CMSIS Debug extension, you can use the Debug Console REPL to enter
[GDB commands](https://sourceware.org/gdb/current/onlinedocs/gdb.html/index.html) while debugging. Before entering
a GDB command, you have to explicitly enter a "greater-than"-character `>` so that the following strings can be
evaluated as a GDB command.

Debug Console input uses the mode of the active editor, which means that it supports syntax coloring, indentation, auto
closing of quotes and other language features.

<!-- markdownlint-disable-next-line MD036 -->
**Example**

The following example shows how to check the currently set breakpoints with the `> info break` command. Afterwards, the
application is run with the `> continue` command.

![Entering GDB commands in the Debug Console REPL](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/entering_gdb_commands.gif)

### Serial Monitor

The [Serial Monitor](https://learn.microsoft.com/en-us/cpp/embedded/serial-monitor?view=msvc-170&tabs=visual-studio) allows users to configure, monitor, and communicate with serial or TCP ports.

## Multi-Core Debug

A GDB server provides multiple connections to the processor cores (identified with `pname`) of a device. The list below shows the output of pyOCD in the DEBUG CONSOLE of VS Code.

```txt
0000680 I Target device: MCXN947VDF [cbuild_run]
0001585 I core 0: Cortex-M33 r0p4, pname: cm33_core0 [cbuild_run]
0001585 I core 1: Cortex-M33 r0p4, pname: cm33_core1 [cbuild_run]
0001585 I start-pname: cm33_core0 [cbuild_run]
0001600 I Semihost server started on port 4444 (core 0) [server]
0001636 I GDB server started on port 3333 (core 0) [gdbserver]
0001641 I Semihost server started on port 4445 (core 1) [server]
0001642 I GDB server started on port 3334 (core 1) [gdbserver]
0007560 I Client connected to port 3333! [gdbserver]
```

The `start-pname` indicates the processor that starts first and boots the system. A debug _launch_ command connects to this processor. Use a debug _attach_ command to connect to  processors that are running. The picture below highlights the parts of the user interface that interact with processors.

1. Select a processor and **Start Debug**. This connects the debugger.
2. **Select a Processor** in the debug toolbar, or
3. Click in **CALL STACK** on a thread or function name to select a processor.
4. The selected processor is also shown in the **CPU Time Status bar**. This processor context is used in the VARIABLES and WATCH view.

![Multicore Debug](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/multicore.png)

> 📝 **Notes:**
>
> - The SEGGER JLink GDB server uses a _launch_ command to connect to a running processor whereas other GDB servers use an _attach_ command.
> - A [Disassembly View](#disassembly) opens only for a selected processor; otherwise the command is shown as disabled.

## Using Trace

CMSIS Debugger supports capturing trace information from Cortex-M processors using Serial Wire Output (SWO). You can configure which trace information the processor generates, capture the resulting trace without stopping program execution, and inspect the decoded trace data directly in Visual Studio Code.

### Trace configuration

Trace configuration consists of these parts:

1. The CMSIS solution file (`csolution.yml`) configures the trace transport and capture method, including the SWO input and output clocks.
2. The `./cmsis/<target>.dbgconf` file configures trace pins, clocks, and other device specific trace communication components.
3. The **Trace Generation** view configures the trace sources in the processor, such as exception trace, instrumentation trace, DWT data trace, event counters, and PC sampling. The trace source configuration is stored separately in a target-specific `.cmsis/<target>.ctrace.yml` file.

This separation allows the trace transport, such as SWO, to be configured independently from the processor trace sources that produce the data.

#### Configure SWO trace in the CMSIS solution

Before configuring individual trace sources, enable SWO trace for the target.

1. Select the debug adapter

    - Open **Manage Solution** and select the debug adapter to use with the target.
    - **Save** the solution configuration before continuing.

    For example, you can use an onboard ST-Link debug adapter with pyOCD.

2. Enable SWO

    From **Manage Solution**, select **Edit csolution.yml** and add a `trace` section to the debugger configuration.

    For example:

    ```yaml
      debugger:
        name: ST-Link@pyOCD
        clock: 4000000
        protocol: swd
        trace:
          - swo-uart:
            mode: file
            input-clock: 84000000
            output-clock: 1500000
    ```

    |  Key  | Description |
    |-------|-------------|
    | `swo-uart` | Selects SWO as the trace output. |
    | `mode: file` | Captures the trace to a file for subsequent analysis |
    | `input-clock` | Specifies the clock used by the target trace hardware. It must correspond to the actual processor or trace clock used by the application. |
    | `output-clock` | Specifies the SWO communication rate used to transfer trace data to the debug adapter. |

    In the example above, the trace input clock is 84 MHz and the SWO output clock is 1.5 MHz.

    > &#x26A0; **Important:**
    >
    > The appropriate clock values depend on the target and application configuration. An incorrect `input-clock` can prevent SWO trace from being decoded correctly. Verify the processor clock used by your application.

    Save `csolution.yml`. The [**Trace Generation**](#configure-trace-sources) view now shows the trace capabilities of the selected processor.

#### Configure trace communication in .dbgconf

Depending on the hardware target, a `.cmsis/<target>.dbgconf` file might exist that lets you configure the trace pin and clock
settings using **Configuration Wizard** view. For example, if you are switching from an off-the-shelf development board
to custom hardware, don't forget to adapt these settings.

#### Configure trace sources

Open the **Trace And Live View** and scroll down to **Trace Generation**.

![Trace Generation](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/trace-generation.png)

By default, the start processor is enabled as a trace source. Select the information that you want to capture. The
available options depend on the trace capabilities of the processor.

##### Timestamps

Enable **Timestamps** for timing information. Timestamps contribute to the cycle information in the decoded
trace. They are normally not displayed as individual trace records.

- **Clock**: reserved for future use.
- **ITM Prescaler**: defines the granularity and hence the number of generated timestamps. A higher value reduces the generated data but also means less accurate timestamps.

##### Exceptions

Enable **Exceptions** to record exception activity.

In the decoded trace, **index** identifies the exception number and **value** identifies the exception event (0x1 - Enter Exception, 0x2 - Exit Exception, 0x3 - Return to Exception/Thread mode).

##### Event Counters

Enable **Event Counters** to include supported processor events in the trace.

Each bit in the decoded **value** indicates that a specific counter wrapped around (0x01 - DWT_CPICNT, 0x02 - DWT_EXCCNT, 0x04 - DWT_SLEEPCNT, 0x08 - DWT_LSUNCT, 0x10 - DWT_FOLDCNT, 0x11 - POSTCNT).

##### Instrumentation Trace

Enable **Instrumentation Trace** to capture information generated through ITM stimulus channels.

- Select the required channels (0 - 31).
- **Privileged** sets group access rights (eight channels at a time). Ports that are used by an operating system can be protected from being
accessed through user-code. When unchecked, accessing ports in **User Mode** is not allowed. Ports are always
accessible when the device is in **Privileged Mode**.

> &#128221; **Note:**
>
> You can reset the selection of the **Event Counters** and **Instrumentation Trace** settings using the **X** on the right.

##### DWT Data Trace

Use **DWT Data Trace** to monitor accesses to a variable or memory location without stopping program execution:

- Specify the **Location** to monitor (variable name or memory location).
- Select the required **Access** type (`Read`, `Write`, `Read Write`).
- Set the **Size** of the variable/memory location (`<Auto>` determines the size by symbol information).
- Select the generated **Output** packets (`value`, `offset`, `PC`, `match`, `PC+value`, `offset+value`, `PC+offset`).
- Select **Match** to only trigger recording when a certain value is matched.
- Set the **Size** of the match (`<Auto>` determines the size by symbol information).

Depending on the processor,
combinations of settings may bot be supported. The validation clearly flags unsupported combinations.

For example, configuring a variable for write access generates a trace record whenever the processor writes to that
variable. The captured value is included in the decoded trace.

A data trace point can also be made sensitive to a particular value (**Match**). Value-dependent configurations can
require additional DWT hardware resources and should therefore only be used when required.

> &#128221; **Note:**
>
> - You can also add a variable by right-clicking it and selecting **Add to Data Trace**.
> - DWT data trace and data access breakpoints use the same underlying hardware resources. Enabling data trace can reduce
> the number of data access breakpoints available to the debugger.

##### PC Sampling

Select a suitable **PC Sampling** frequency to periodically record the program counter.

The available sampling configuration depends on the processor.

##### Advanced Settings

- **Time Synchronization**: reserved for future use.
- **Stream Synchronization** determines how often a synchronization packet is generated to allow a decoder to synchronize into a captured trace stream. Default for ITM/DWT is every 16 M cycles.

#### Validate the trace configuration

CMSIS Debugger automatically validates changes made in the **Trace Generation** view.

An invalid or unsupported setting is indicated by an error icon:
![Error icon](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/trace-gen-error.png). Errors are
propagated through the configuration hierarchy so that an error remains visible even when the affected section is
collapsed.

Hover over the error indicator to display additional information.

Some validation requires information from the application image. If validation reports that the application image does
not exist, build the solution and allow the trace configuration to be validated again.

Validation also detects configurations that are not supported by the target trace hardware. For example, a processor
might support PC information for some DWT access types but not for others.

#### Save the trace configuration

After configuring the required trace sources and successful validation, press the save button
![Save trace button](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/save-trace.png).

CMSIS Debugger stores the trace source configuration in `.cmsis/<solution-set>.ctrace.yml`. The filename corresponds to the
active target and target-set.

Use ![Revert](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/trace-revert.png) to discard
unsaved changes and restore the previously saved trace configuration.

> &#128221; **Note:**
>
> You normally do not need to edit the `<solution-set>.ctrace.yml` file directly. Configure the required trace sources using
> the **Trace Generation** view.

### Capture SWO trace

After configuring and saving the trace settings:

- Build the application if not done already.
- Start a debug session.
- Run the application.
- Stop execution after the period that you want to analyze.

With [`mode: file`](#configure-swo-trace-in-the-cmsis-solution), the SWO trace stream is captured and the decoded trace
is automatically made available as a CSV file.

> &#x26A0; **Important:**
>
> Newly captured SWO trace is appended during a debug session until trace source settings change. Copy or rename a CSV
> file before you start the next capture if you need to preserve previous trace.

### Review captured trace data

In the debug toolbar, use the ![Show captured trace](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/trace-show-captured.png) button to open the generated `.csv`
trace file in Visual Studio Code.

![Trace Data View](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/trace-data-view-csv.png)

The trace viewer displays the decoded trace records in a table and supports filtering, sorting, keyboard and mouse
navigation, selecting records, and copying trace data.

Use the column controls to sort the trace. Successive selections cycle through ascending, descending, and the original
trace order.

Use filtering to locate specific records or values within the captured trace.

Press **Ctrl/&#8984;+F** and enter text to search the current filtered and sorted table.
Search is case-insensitive. Visible matches are highlighted, and the current matching cell has a distinct outline.
With the Find field focused, press **Enter** or **Shift+Enter** to move to the next or previous match.
You can also use **F3** or **Shift+F3**. Navigation wraps at either end of the table. Press **Escape**
to close Find. Results update automatically when the table changes.

The meaning of **index** and **value** depends on the trace source that generated the record:

- For DWT data trace, **value** contains the **value** captured when the configured memory location was accessed.
- For exception trace, **index** identifies the exception number and **value** identifies the corresponding exception
  event.

Timestamp information is incorporated into the cycle information rather than being displayed as separate timestamp
records.

#### Trace data navigation

Select a data cell to work with an individual value clicking twice on it with the mouse. Use the arrow keys to move
between cells, or press Escape to clear the cell selection. You can still select rows and navigate to traces as before.

Right-click a cell and choose **Copy Value** to copy that cell’s value, or choose **Copy Row** to copy its row.

#### Locate the source of a trace record

You can correlate a captured trace record with the configuration that generated it.

Hold **Ctrl/&#8984;** and select a trace record in the CSV viewer. CMSIS Debugger highlights the corresponding
configuration in the **Trace Generation** view.

For example, selecting a DWT data trace record identifies the DWT data trace point that generated the record.

### Change trace settings during debugging

You can modify trace source settings while a debug session is active.

Changes that have not yet been saved are indicated in the **Trace Generation** view. The view also indicates unsaved changes when the affected configuration section is collapsed.

Press ![Save button](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/save-trace.png) to store the updated configuration.

The new configuration is used once execution is resumed.

#### Handle trace overflow

An **overflow** record indicates that trace information was lost because the generated trace exceeded the available
trace bandwidth.

When overflow occurs, consider reducing the amount of enabled trace information or adjusting the trace configuration to
reduce bandwidth consumption. For example, changing timestamp or ITM-related settings can reduce the amount of
generated trace data.

> &#128221; **Note:**
>
> A capture file containing overflow records indicates gaps in the trace. Take this into account when analyzing the captured
> data.

#### Consider hardware resource limitations

Cortex-M trace functionality uses hardware resources that vary between processors. The number and capabilities of DWT
comparators, trace sources, and supported trace combinations therefore depend on the selected target.

In particular, DWT data trace shares comparator resources with data access breakpoints. Advanced data trace
configurations, such as value-dependent trace points, can consume additional hardware resources.

CMSIS Debugger validates the configuration and reports combinations that are not supported by the selected processor.

When configuring several trace sources, enable only the information required for the current investigation. This
preserves both target trace resources and available SWO bandwidth.

> &#128221; **Note:**
>
> Trace-related DWT configuration is performed before GDB configures data access breakpoints. As a result, DWT
> resources allocated for trace may prevent GDB from setting previously functional data access breakpoints.
>
> Note that GDB installs data access breakpoints immediately before execution resumes and removes them when execution
> stops.

## Extension Functionality

This extension adds functionality to work seamlessly with other extensions.

- A [debug configuration provider](https://code.visualstudio.com/api/references/vscode-api#DebugConfigurationProvider)
for the type `gdbtarget` which comes with the [CDT GDB Debug Adapter Extension](https://marketplace.visualstudio.com/items?itemName=eclipse-cdt.cdt-gdb-vscode).
This provider manages the use of tools shipped with the extension:
    - If option `target`>`server` is set to `pyocd`, then it expands to the absolute path of the built-in pyOCD distribution.
- CMSIS specific _launch_ configuration items for the `*` debugger type, i.e. visible for all debugger types.
It depends on the actually used debug adapter type if this information is known and utilized.

## Known Limitations and Workarounds

### Internal Errors on stepping through code

There is an [chip errata](https://developer.arm.com/documentation/SDEN1068427/latest/) that single stepping on Cortex-M7 r0p1 processors enters the pending exception handler incorrectly which may result in error messages. Check the processor revision that is shown at debug start in the DEBUG CONSOLE.

**Workaround/Solution**:

Some devices allow to stop timer interrupts with control registers. For the example the STM32 devices have `DbgMCU_APB1_Fz` registers. Stop all timers that are active in your application. This can be typially configured in the [`*.dbgconf` file](https://open-cmsis-pack.github.io/cmsis-toolbox/build-overview/#device-configuration) of your project.

### pyOCD fails to load `*.cbuild-run.yml` in the default configuration

When I use the default debug configuration for pyOCD, I get errors that pyOCD cannot find the solutions
`*.cbuild-run.yml` file.

**Possible Reasons**:

1. The application's CMSIS solution was initially built with a CMSIS-Toolbox version prior to v2.8.0 which is
the first version to generate `*.cbuild-run.yml` files.
1. You are using an [Arm CMSIS Solution](https://marketplace.visualstudio.com/items?itemName=Arm.cmsis-csolution) extension
prior to v1.52.0 which is the first version to fully support the `${command:cmsis-csolution.getCbuildRunFile}` command.

**Workarounds/Solutions**:

1. Update the CMSIS-Toolbox to the latest version. Additionally, you may have to run `cbuild setup --update-rte`
in a terminal for a first-time generation of `*.cbuild-run.yml` file in an existing workspace.
1. Update to Arm CMSIS Solution extension v1.52.0. Alternatively, replace
`${command:cmsis-csolution.getCbuildRunFile}` with the path to the `*.cbuild-run.yml` in your workspace
(`cmsis`>`cbuildRunFile` debug configuration setting).

### AXF files built with Arm Compiler 6 toolchain

When I download an AXF file built with Arm Compiler 6, I see the following warning and my application
does not execute correctly. This happens regardless of the selected GDB server.

```txt
warning: Loadable section "RW_RAM0" outside of ELF segments
  in /path/to/my/application.axf
```

**Possible Reason**: `arm-none-eabi-gdb` does not correctly load ELF program segments due to the way that
Arm Compiler 6 generates section and program header information when scatter loading is used.

**Workaround**: You can generate a HEX file for the program download, and the ELF file for debug purposes only.
The following steps are required if you build a [CSolution](https://open-cmsis-pack.github.io/cmsis-toolbox/build-overview/)-based
application with the [CMSIS-Toolbox](https://open-cmsis-pack.github.io/cmsis-toolbox/):

1. Edit the `*.cproject.yml` file(s) of your application.
1. Modify the [`output:type:`](https://open-cmsis-pack.github.io/cmsis-toolbox/YML-Input-Format/#output) node
to generate both an `elf` and a `hex` file:

```yml
  output:
    type:
      - elf
      - hex  
```

1. Build the solution.
1. Keep the default configuration's `program` setting as is.

```txt
"program": "${command:cmsis-csolution.getBinaryFile}",
```

1. Modify the default debug configuration's `initCommands` list, so that the `load` command gets the relative
path to the generated HEX file.

```json
"initCommands": [
    "load ./relative/path/to/my/application.hex",
    "break main"
],
```

This instructs the debugger to load the debug information from the ELF file and to use the HEX file
for program download.

### `arm-none-eabi-gdb` requires DWARF5 debug information

`arm-none-eabi-gdb` generates the following warnings when I debug ELF files with [DWARF](https://dwarfstd.org/) debug
information of standard version 4 and earlier. And the debug illusion seems to be broken in many places.  

```txt
warning: (Internal error: pc 0x8006a18 in read in CU, but not in symtab.)
```

**Possible Reason**: `arm-none-eabi-gdb` works best with DWARF debug information of standard version 5.

**Solution**: Make sure to build your application ELF file with DWARF version 5 debug information. Please refer to
your toolchain's user reference manual. This may require updates to all build tools like compiler and assembler.
For example use `-gdwarf-5` for `armclang`.

### Broken debug illusion

When debugging ELF files with [DWARF](https://dwarfstd.org/) debug information of standard version 4 and earlier,
`arm-none-eabi-gdb` generates the following warnings:

```txt
warning: (Internal error: pc 0x8006a18 in read in CU, but not in symtab.)
```

The debug illusion will be broken in many places.

**Possible Reason**: Missing DWARF5 debug information

`arm-none-eabi-gdb` works best with DWARF debug information of standard version 5.

**Solution**: Build the ELF file using DWARF5

Make sure to build your application ELF file with DWARF version 5 debug information.

### pyOCD port not available

When starting a debug session, you might see this error:

![Remote communication error](https://github.com/Open-CMSIS-Pack/vscode-cmsis-debugger/raw/main/images/remote_comms_err.png)

**Possible reason**: A running instance of pyOCD

This error might occur if a previous debug session has ended prematuerly and pyOCD has not exited. The orphaned instance
will still keep the port open (usually 3333) and thus you won't be able to open the port again in the new session.

**Solution**: Check open files and kill pyOCD

On Linux and macOS you can check the running open files using the [`lsof`](https://de.wikipedia.org/wiki/Lsof) command:

```sh
sudo lsof -i -n -P | grep 3333

Python    41836       user01    3u  IPv4 0xa6ef66ad5be49a4f      0t0    TCP *:3333 (LISTEN)
pyocd     41842       user01    8u  IPv4 0x9d09900145f3ca41
```

To kill the running pyOCD process, use:

```sh
sudo killall pyocd
```

On Windows systems, use the
[Windows Task Manager](https://learn.microsoft.com/en-us/troubleshoot/windows-server/support-tools/support-tools-task-manager)
or the [Process Explorer](https://learn.microsoft.com/en-us/sysinternals/downloads/process-explorer) to find orphaned
processes.

## Requirements

- **GDB** supporting the GDB remote protocol. `arm-none-eabi-gdb` is included in CMSIS Debugger extension. To use a different GDB installation, enter the full path/filename to the executable in the `gdb:` node of the `launch.json` file.

- **pyOCD** for connecting to a target. pyOCD is included in CMSIS Debugger extension. To use a different pyOCD installation, enter the full path/filename to the executable in the `target:` `server:` node of the `launch.json` file.

- **SEGGER® J-LINK®** is an alternative GDB server for target connection. Install the latest
[J-LINK Software and Documentation Pack](https://www.segger.com/downloads/jlink/#J-LinkSoftwareAndDocumentationPack)
from [SEGGER](https://www.segger.com/). Ensure all required drivers and host platform-specific settings are done. The extension expects that the `PATH` environment variable is set to the J-Link executables.

## Related projects

Related open source projects are:

- The [Open-CMSIS-Pack](https://www.open-cmsis-pack.org/) project includes the CMSIS Debugger extension.
- [Eclipse® CDT.cloud™](https://eclipse.dev/cdt-cloud/) hosts a number of components and
  best practices for building customizable web-based C/C++ tools.
- [pyOCD](https://pyocd.io/), a Python based tool and API for debugging, programming, and exploring Arm Cortex®
  microcontrollers.
- [GDB](https://www.sourceware.org/gdb/), the debugger of the GNU Project.

## Trademarks

- Arm and Cortex are registered trademarks of Arm Limited (or its subsidiaries or affiliates) in the US and/or
  elsewhere.
- Windows, Visual Studio Code, VS Code, and the Visual Studio Code icon are trademarks of Microsoft Corporation.
- Mac and macOS are trademarks of Apple Inc., registered in the U.S. and other countries and regions.  
- Eclipse, CDT, and CDT.cloud are trademarks of Eclipse Foundation, Inc.  
- SEGGER and J-LINK are registered trademarks of SEGGER Microcontroller GmbH.  
- Node.js is a registered trademark of the OpenJS Foundation.  
- GDB and GCC are part of the GNU Project and are maintained by the Free Software Foundation.  
