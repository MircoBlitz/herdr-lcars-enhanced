# LCARS Mirror

- Human source: [LCARS Mirror](../mirroring.md). Index: [README](README.md).
- Capability: existing local/remote workspace terminal → new pane in current **local** workspace. Keep source shell visible/usable beside local work; no second source shell.
- Native Herdr/Core workflow; no LCARS mirror button/custom engine. Not file copy/deployment/NAS backup. Terminal-backed source panes only, not arbitrary mod panes.

## Prerequisites and authorization

- Herdr + hc already locally available. Source terminal already running/chosen/authorized; remote source uses existing authorized Herdr Machine connection. No install/new connection/duplicate source shell.
- Current target workspace local. Remote target split would execute attach on that machine; remote target support not established/tested here.
- Resolve source, caller target pane, split direction and input permission before setup. Setup changes visible topology; requires grant. New pane takes focus. Preserve occupied/foreign panes; no repurposing.
- Source stays original; mirrored input acts same terminal, not independent copy. Coordinate competing controllers.

## Setup

1. Resolve caller `HC_TERMINAL_ID` against `herdr-app ls`; retain local workspace/tab/pane. Terminal ID ≠ pane ID. Missing/ambiguous mapping or nonlocal target → stop setup.
2. Select actual authorized source from verified Herdr mapping. Address formats: local `t7`/name; remote `machine/t7`. Examples only; never guess IDs or start replacement shell.
3. Resolve actual local executable path, e.g. `command -v hc`; use result, not assumed install path.
4. Create ordinary local split with explicit caller pane, agreed right/down direction, argv. Replace all placeholders; commands below not executed validation.

```sh
herdr-app do pane.split '{"pane":"<caller-pane-id>","direction":"right","argv":["<actual-hc-path>","attach","<verified-source-address>"]}'
```

- Watch-only argv instead:

```json
["<actual-hc-path>", "attach", "--observe", "<verified-source-address>"]
```

- `--observe`: never type/resize source. Normal attach permits both. `--history` default0; recipe requests no extra history. No documented pane.split `focus:false`.

5. Retain returned IDs; confirm new local workspace/tab/pane/terminal mapping through `herdr-app ls`. Local mirror-host terminal ≠ source terminal.
6. Read mirror-host visible screen; verify source mapping, actual host/user/cwd/shell/readiness before input. Local attach process metadata insufficient. Mismatch → stop, no fresh connection.

- `terminal.show`: navigate/show existing terminal; no duplicate mirror pane, not substitute setup.

## Use same route

- After setup, all task read/input through local mirror-host terminal; no fresh direct remote-source route.

```sh
hc read --lines 0 <mirror-host-terminal>
hc send <mirror-host-terminal> '<literal-command>'
hc keys <mirror-host-terminal> <authorized-keys>
```

- read lines0 = visible screen. send = text + Enter. Input only when ready/authorized; observe mode not input route. Busy source shell → no status-query input.
- Missing result/exit evidence stays unknown; no new SSH/Machine/direct-source query to manufacture completion.

## Separate lifecycles

- Ctrl+\ detaches local hc attach; only under actual own-mirror detach grant.
- Closing local mirror pane ends local terminal/attach, not automatically source. Attach exit/local close ≠ source command completion.
- `exit` typed through mirror acts on source shell; never use merely to close local mirror. Closing original source pane/tab/workspace can end contained terminals.
- Preserve needed/explicit keep-open contexts; clean only authorized owned context.

## Native references and evidence

- `herdr-app --skill`, `hc --skill`: installed native manuals. `herdr-app commands`: app arguments. `hc attach --help`: attach options.
- Generated local AGENTS.md/herdr.d.ts: effective Herdr app config root, HERDR_APP_HOME when set, otherwise ~/.config/herdr-app. Resolve installed root; no personal skill dependency.
- Contract checked against Herdr0.1.20/local hc0.1.23 + native references. Live check 2026-12-04: create dedicated workspace on existing connected remote Machine; attach its terminal in right pane of current local macOS workspace; verify returned source/host IDs. Local host read lines0 + screenshot show remote shell prompt.
- Narrow input check, lead-observed: existing remote Docker shell readiness verified through local mirror host → printf English same-terminal/shared-output/shared-input explanation → shell read held for photos → Enter through mirror → subsequent local read confirms actual source shell prompt. Shared output/source input tested narrowly; arbitrary workloads/observe/detach/reconnect untested. Mirror remains open; remote target workspace not promised.
- Public screenshots: [Spaces](../../preview.png), [Agents](../screenshots/agents.png), full-window4112×2580 PNGs, lead privacy-reviewed. Fictional DISPLAY labels/paths; actual live agents/statuses + real mirrored Docker terminal. Original names + actual records/IDs/state/actions untouched; no screenshot/demo mode shipped. Additional [Palette image](../screenshots/palette.png): real native English palette capture composited onto existing anonymized Spaces screenshot; not single full-window capture. Spaces/Agents unchanged. Native layouts/blitz-lcars.svg remains layout-picker illustration, distinct from public screenshot. [Repository](https://github.com/MircoBlitz/herdr-lcars-enhanced): layout + required mods + RECIPE + real preview.png; native topic `herdr-layout`.
