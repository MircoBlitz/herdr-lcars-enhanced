# LCARS Mirror

LCARS Mirror displays an existing terminal from a local or remote workspace in a new pane of the current local workspace. This keeps a remote shell visible and usable beside local work without starting a second shell on the source.

LLM readers can use the [compact counterpart](llm/mirroring.md). Return to the [documentation index](README.md).

The workflow uses native Herdr and Herdr Core features. LCARS adds neither a mirror button nor a custom engine. It does not copy files, deploy packages or make NAS backups. Only terminal-backed panes can be mirrored, not arbitrary mod panes.

## Prerequisites

Herdr and `hc` must already be available locally. The source terminal must already be running and authorized for this use. A remote source uses the existing authorized Herdr Machine connection. This workflow creates no new connection or extra source terminal and installs nothing.

The current target workspace must be local. A split in a remote workspace would run `hc attach` on that machine. That target configuration is neither supported by this guide nor verified here.

Resolve the source terminal, target pane, split direction and input permission before setup. The new mirror pane takes focus. Do not repurpose occupied or foreign panes. With shared control, all input acts on the same terminal; the mirror is not an independent copy.

## Mirror into the current local workspace

The commands below are templates. Replace every placeholder with a verified value. Setup changes the visible pane arrangement and requires authorization for that change.

1. Resolve the calling terminal's `HC_TERMINAL_ID` against `herdr-app ls` to find its workspace, tab and pane. Verify that the workspace is local. A terminal ID is not a pane ID. If the variable is missing or the mapping is unclear, stop before creating a split.
2. Select the existing source terminal from the verified Herdr mapping. Local addresses can be IDs such as `t7` or names; remote addresses are machine-qualified, such as `machine/t7`. These are format examples, not usable target values. Do not guess IDs or start a replacement shell.
3. Find the actual local `hc` executable path, for example with `command -v hc`. Use that path in the argument vector, not an assumed installation path.
4. Create an ordinary local split beside the resolved caller pane. Explicitly supply the pane, agreed direction (`right` or `down`) and argument vector.

```sh
herdr-app do pane.split '{"pane":"<caller-pane-id>","direction":"right","argv":["<actual-hc-path>","attach","<verified-source-address>"]}'
```

For an observation-only mirror, use this argument vector instead:

```json
["<actual-hc-path>", "attach", "--observe", "<verified-source-address>"]
```

`--observe` sends neither input nor resize events to the source. Normal attach permits both. `--history` defaults to `0`; this workflow requests no additional history. No `focus:false` option is documented for `pane.split`.

5. Retain the returned IDs and confirm the new local workspace, tab, pane and terminal mapping with `herdr-app ls`. The new local terminal is the mirror host, not the source terminal.
6. Read the mirror host's visible screen. Before sending input, verify the actual source, host, user, working directory, shell and input readiness. Local `hc attach` process metadata alone does not establish the source shell's state. Stop on a mismatch rather than opening another connection.

`terminal.show` navigates to an existing terminal or displays it in a pane. It does not create a second mirror pane and is not a substitute for this workflow.

## Work through the mirror

After setup, read and send input through the **local mirror-host terminal**, not a new direct route to the remote source. These templates apply to authorized agent operation:

```sh
hc read --lines 0 <mirror-host-terminal>
hc send <mirror-host-terminal> '<literal-command>'
hc keys <mirror-host-terminal> <authorized-keys>
```

`hc read --lines 0` reads the visible screen. `hc send` sends text followed by Enter. Send input only when readiness and authorization are confirmed. An observation-only mirror is not an input route. Do not type status queries into a shell that is running a command. Missing result or exit confirmation remains unknown; do not replace it with fresh SSH, Machine or direct-source queries.

## Detach and close

`Ctrl+\` detaches the local `hc attach`. Use it only when authorized to detach your own mirror. Closing the local mirror pane also ends its local terminal and attach process, not automatically the source terminal. Neither attach ending nor the mirror closing proves that a source command has finished.

By contrast, typing `exit` through the mirror acts on the source shell. Do not use it just to close the mirror. Closing the original source pane, tab or workspace can end its terminals. Source and mirror have separate lifecycles; preserve contexts that are still needed or explicitly required to stay open.

## References and verification

The installed native manuals are available through `herdr-app --skill` and `hc --skill`. `herdr-app commands` describes app arguments; `hc attach --help` describes attach options. Generated local `AGENTS.md` and `herdr.d.ts` are in the effective Herdr app configuration directory: `~/.config/herdr-app` by default, or `HERDR_APP_HOME` when set.

This description was checked against the CLI contract for Herdr 0.1.20, local `hc` 0.1.23 and the native references. On 4 December 2026, a dedicated test workspace was created on an existing connected remote Machine and its terminal mirrored into a right-hand pane of the local macOS workspace. Returned source/host IDs were checked; `hc read --lines 0` and a screenshot showed the remote shell prompt in the local mirror pane.

Source readiness was then verified through the local mirror host. The existing remote Docker shell printed an English explanation of same-terminal/shared-output/shared-input with `printf` and waited in shell `read` for the photos. Enter was sent through the mirror; a subsequent local read confirmed return to the actual source shell prompt. This narrowly verifies shared output and source input, not arbitrary workloads. Observe mode and detach/reconnect remain untested. The mirror remains open; this check does not establish support for a remote target workspace.

The privacy-reviewed [Spaces](../preview.png) and [Agents](screenshots/agents.png) captures are full-window 4112 × 2580 PNGs. Fictional display labels and paths protect privacy; agents/statuses and the mirrored Docker terminal are real. Original names and actual records, IDs, state and actions were untouched; no screenshot/demo mode ships. The additional [Palette image](screenshots/palette.png) composites a real native English palette capture onto the existing anonymized Spaces screenshot; it is not a single full-window capture. Spaces and Agents remain unchanged. `layouts/blitz-lcars.svg` remains the native layout-picker illustration, not the public screenshot. The [repository](https://github.com/MircoBlitz/herdr-lcars-enhanced) packages the layout, required mods, RECIPE and real `preview.png` for the native `herdr-layout` topic.
