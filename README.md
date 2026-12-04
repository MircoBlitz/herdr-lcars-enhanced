# LCARS Enhanced for Herdr

LCARS Enhanced builds on Josef Kuepker's original LCARS interface for Herdr. Its extensions include six modules, machine and workspace hierarchies, editable palettes, and pane and footer telemetry. Internal paths, mod IDs and state keys remain `blitz-lcars`. Make changes in this repository, then copy them to the Herdr configuration—not the other way round.

LLM readers can use the [compact counterpart](docs/llm/README.md). The [documentation index](docs/README.md) links to the [RECIPE](RECIPE.md), which covers structure, controls and limits.

## Main View

![LCARS Enhanced — Main View](docs/screenshots/main-view.png)

Original main view (Spaces) with fictional display labels and paths for privacy; live agents/statuses and the mirrored Docker terminal are real. The same image remains at [`preview.png`](preview.png) for the Herdr gallery. See also the [Agents screenshot](docs/screenshots/agents.png). Both are full-window 4112 × 2580 PNGs. The [Palette image](docs/screenshots/palette.png) composites a real native English palette capture onto the existing anonymized Spaces screenshot; it is not a single full-window capture. No real records, IDs, state or actions were changed for the screenshots, and no screenshot/demo mode ships. `layouts/blitz-lcars.svg` remains the native layout-picker illustration.

## What makes it Enhanced?

The additions help you find work across machines, keep terminal context visible and follow agent activity without leaving the workspace.

![Annotated LCARS Enhanced feature overview](docs/screenshots/enhanced-features.png)

Annotated Spaces screenshot with highlighted controls, captions and arrows. The status swatches are illustrative; this still image does not show pulse animations. The source workspace and its mirrored terminal are highlighted together.

1. **Organize across machines.** Machines, groups and linked worktrees form a hierarchy you can fold and unfold to keep related work together.
2. **Keep terminal context visible.** Each pane shows its current directory and, when known, its Git branch.
3. **Follow agent activity.** Pane WORKING and WAITING show approximate observed totals, not exact runtime measurements. They reset on app/mod reload. Working caps use a rainbow; needs-attention caps pulse white across panes, sidebar and tabs.
4. **See the wider picture.** Footer REMOTES summarizes health across configured remotes. WORK TIME sums observed working time across agents and machines; parallel agents add separately, and the total resets on app/mod reload.
5. **Recognize the active workspace.** The same background and text colour link a workspace to its first tab and focused pane. Later tabs and unfocused panes retain independent colours.
6. **Edit shared palettes.** Machines, groups and workspaces each have twelve editable background slots and one shared text colour.
7. **Choose the view you need.** Spaces shows the hierarchy; Agents groups agents by status so you can find work that needs attention.
8. **Bring another workspace into view.** [Mirror an existing local or remote terminal](docs/mirroring.md) into your active local workspace. Both views share the same terminal, input and output. This uses native Herdr/Core functionality, not a separate LCARS mirroring engine.

See the [RECIPE](RECIPE.md) for controls and limits.

## Tell your agent

With Herdr already installed and started once, copy this instruction to your agent. If a nonempty `HERDR_APP_HOME` is set, replace `~/.config/herdr-app/AGENTS.md` with `AGENTS.md` inside that effective configuration directory.

```text
Read ~/.config/herdr-app/AGENTS.md, then add this layout: https://github.com/MircoBlitz/herdr-lcars-enhanced
Read the RECIPE and package files first. Explain local program execution and native status reads before proceeding.
Check every incoming layout/mod name; stop on collisions and never overwrite existing names. Preserve personal configuration, sessions and state.
```

Prefer to copy it yourself? Follow [Deploy to Herdr](#deploy-to-herdr). No installer package or npm step is needed.

## Deploy to Herdr

The commands below are recommendations for copying the package to another instance, not an installer tested on every platform. Read the RECIPE and package files first. The mods run local programs for Git discovery, group creation and the legacy colour chooser; the footer reads machine status through native `hc machine ls --json`. The custom mods make no direct network requests and do not run Git remotely.

Never overwrite existing layout or mod names in another user's installation. Before copying, check every incoming name under `layouts/` and `mods/` against the destination. Stop on a collision. Alternatively, an agent can rename all affected layout files, mod folders, layout mod references and internal `mods/<name>/` paths together. A backup alone does not permit overwriting.

Herdr must already be installed and have been started once, with `herdr-app` on PATH. Copy from this repository into the intended instance's configuration directory. The default is `~/.config/herdr-app`; a nonempty `HERDR_APP_HOME` takes precedence. Use the same environment for copying and switching layouts. These commands install neither Herdr nor helper programs.

On macOS or Linux with Fish:

```fish
set herdr_home "$HOME/.config/herdr-app"
if set -q HERDR_APP_HOME; and test -n "$HERDR_APP_HOME"
    set herdr_home "$HERDR_APP_HOME"
end
set collision 0
for source in layouts/* mods/*
    if test -e "$herdr_home/$source"
        echo "Name collision: $herdr_home/$source"
        set collision 1
    end
end
if test $collision -eq 0
    mkdir -p "$herdr_home/layouts" "$herdr_home/mods"
    cp -R layouts/. "$herdr_home/layouts/"
    cp -R mods/. "$herdr_home/mods/"
end
```

On Windows with PowerShell, including Herdr with WSL terminals:

```powershell
$herdrHome = Join-Path $HOME '.config/herdr-app'
if ($env:HERDR_APP_HOME) { $herdrHome = $env:HERDR_APP_HOME }
$ErrorActionPreference = 'Stop'
foreach ($root in 'layouts', 'mods') {
    foreach ($item in Get-ChildItem -LiteralPath $root) {
        $relative = Join-Path $root $item.Name
        if (Test-Path (Join-Path $herdrHome $relative)) {
            throw "Name collision: $relative"
        }
    }
}
New-Item -ItemType Directory -Force -Path "$herdrHome/layouts", "$herdrHome/mods" | Out-Null
Copy-Item -Recurse layouts/* "$herdrHome/layouts/"
Copy-Item -Recurse mods/* "$herdrHome/mods/"
```

After copying successfully, run `herdr-app check mods/<name>` from this repository for each of the six mod directories. Only after all checks pass, switch in the same environment with `herdr-app do layout.switch --name blitz-lcars`. Adjust these names too if the package was renamed.

WSL mode here means a Windows Herdr app with Linux terminals and file paths. The app configuration stays on Windows. Copy on the Windows host, not into the WSL distribution's home directory.

The collision check assumes the destination does not change during copying. Stop on copy errors; switch only after copying succeeds and all six mod checks pass. The commands delete no existing files. `settings.json`, `keys.json` and saved sessions are neither supplied nor replaced. Personal groups, colours and ordering live in Herdr state and are not transferred.

The palette UI has passed interactive acceptance in the existing local macOS instance. These copy instructions do not establish installation or runtime behavior on other systems.

## Requirements and controls

Herdr supplies the standard `files`, `changes`, `workspace-chrome` and `worktree` mods and program icons. A compatible Herdr version must provide these dependencies, including `mods/workspace-chrome/branch.svg`. Antonio Regular, SemiBold and Bold, with `OFL.txt`, are bundled in `mods/blitz-lcars/fonts/`; Herdr loads fonts from a mod's `fonts/` directory. The layout selects JetBrains Mono for terminals and Geist for general UI; custom labels use Antonio. Available fonts and Herdr settings affect rendering.

The footer's left-hand controls are SETTINGS, ADD MACHINE and COLOUR PALETTE. ADD MACHINE opens machine settings; the old sidebar button is removed.

COLOUR PALETTE opens three editable palettes for machines, groups and workspaces. Each has twelve exact background colours and one shared text colour. Enter colours as `#RRGGBB` and save with Apply. Any invalid value prevents all changes from being saved. Close discards unapplied drafts. The editor occupies 52% of the window width and 62% of its height, with scrollable content.

Click a machine, group or workspace colour cap to open its palette's twelve slots. Selection saves immediately and closes the dialog, which occupies 24% of the window width and 62% of its height. Right-click the cap, or choose Reset to default, to restore its identity-derived default slot. Existing custom hex colours remain until a slot is chosen. Editing a slot affects every element using it; text colour applies to the whole palette. Machine colour also appears in the footer. Check contrast yourself; colours are not adjusted automatically.

The first unnamed tab uses the workspace name; an explicit tab name takes precedence. The first tab and focused pane share the workspace background and text colour. Later tabs, unfocused panes and independently coloured agents retain the legacy individual colour chooser. Only that chooser uses an app-host helper: `osascript` on macOS, `powershell.exe` or `pwsh` with WinForms in STA mode on Windows, or `zenity` or `kdialog` on Linux. Windows with WSL terminals uses the Windows branch. Cancellation leaves the colour unchanged; missing or failed helpers report “Color unchanged”. Calls have a ten-minute timeout. Right-click opens Choose/Reset/Close.

Right-click workspace, tab or pane labels to rename them. Groups are created and renamed inline.

The top bar no longer shows workspace or machine labels on the right. After Changes and any platform window controls, a 28 × 28px Herdr PNG is centred in a same-background 56 × 28px endcap. Machine and group names, including Ungrouped, are uppercase for display only; the local machine label remains THIS COMPUTER. Selected agents use the same white 3px baseline and native marquee as workspaces.

Pane headers are 32px high, with 28px internal fields, 16px titles and 15px information labels. They show only their own terminal or agent's data. The cwd displays a path suffix of at most 48 Unicode characters, including a leading ellipsis; the tooltip shows the full path. A known branch appears as `GIT:`. Agents show WORKING and WAITING simultaneously as independent, approximate observed totals in total minutes and seconds (`minutes:ss m`); idle/done retain them. Shell and mod panes show no agent times. Blocked status caps pulse white throughout the panes, sidebar and top tabs; the working rainbow remains.

Footer REMOTES covers all configured remotes, not just the active workspace, and is hidden when none exist. Native `hc machine ls --json` runs at most once every five seconds, with one request in flight; it does not change connections. Unknown states and errors are not presented as reconnects. Adjacent WORK TIME sums only observed working time across all agents and machines, in `hours:mm:ss h`. Parallel agents add separately; ended contributions remain. All counters are memory-only, reset on app/mod reload and reconstruct no history. Hidden views keep counting without redraw; small observation gaps are accepted. Tooltips explain these limits.

The top bar draws window controls when the platform reports `window().buttons`. The footer shows `⌘⇧P COMMANDS` on macOS and `CTRL+SHIFT+P COMMANDS` elsewhere. Clicking opens the command palette. The label shows the default shortcut, not the configured binding.

## LCARS Mirror

[LCARS Mirror](docs/mirroring.md) displays and controls an existing terminal from a local or remote workspace in a new pane of the current local workspace. Source and mirror share the same terminal. The workflow uses native Herdr/Core, with no custom mirror button or extra engine. It does not copy files or make backups.

## Verification

After the `checking()` guard was added to `installed-agents-menu`, all six project mods passed `herdr-app check` on macOS with Herdr 0.1.20 without the former asynchronous HostModule warning. All JavaScript syntax checks and the executed helper/mock tests passed. Native Git fixtures covered ordinary repositories, separate Git directories, linked worktrees and a submodule-style administration directory—not full submodule registration. Remote failure transitions were tested with mocks, not full live connection-failure mutation tests. The native check covers initial loading, not a complete UI test.

Local macOS acceptance confirmed both palette dialog sizes, three palettes with twelve backgrounds and a text colour each, Close discarding drafts, rejection of `#XYZ123` on Apply, workspace slot/text propagation to the first tab and focused pane, machine colour in the footer, and group reset. Settings persisted after a Herdr restart. Names, animations and existing controls stayed unchanged. Static correctness review found no issues. Linux, Windows and WSL runtime behavior remains unverified.

LCARS Mirror setup from a remote test workspace to a right-hand local pane was exercised. Source readiness and the remote Docker shell prompt were verified through the local mirror host. Through that host, `printf` output, a shell `read` held for the photos, Enter input and return to the source shell prompt were verified. This narrowly tests shared output and source input; observe mode, detach/reconnect and arbitrary workloads remain untested. The mirror remains open. See the [Mirror guide](docs/mirroring.md) for details.

## Scope and release status

Files and Changes intentionally retain their framed native panels. Bare embedding was rejected and is not backlog work. The accepted file viewer is read-only; editing and saving are out of scope.

The [agreed palette reference](design/palette-preview.html) shows the implemented defaults as an HTML preview, not a Herdr dialog. The palette feature did not redesign the base theme or agent animations.

Repository: [MircoBlitz/herdr-lcars-enhanced](https://github.com/MircoBlitz/herdr-lcars-enhanced). Native guidance and the [Herdr gallery sharing contract](https://herdr.dev/gallery/#share) specify a public GitHub repository with topic `herdr-layout`, the layout, required mods, RECIPE and a real `preview.png`. The [Spaces](preview.png) and [Agents](docs/screenshots/agents.png) screenshots remain unchanged. The additional [Palette image](docs/screenshots/palette.png) is the accepted composite described above.

No extra logo, npm package or package manifest is required by that contract. `.pi/` and `.pi-tmp/` are Git-ignored and excluded from publication; personal configuration is not bundled.

## Credits and licences

The extensions use the [MIT licence](LICENSE), which retains Copyright (c) 2026 Josef Kuepker and Copyright (c) 2026 LCARS Enhanced contributors. Third-party code, fonts and icons retain their respective licences and notices.

Thank you to Josef Kuepker for the [original LCARS foundation](https://github.com/jkuepker/herdr-layouts/tree/main/lcars), extended and developed further here. The [original MIT licence](https://github.com/jkuepker/herdr-layouts/blob/main/LICENSE), Copyright (c) 2026 Josef Kuepker, is preserved in full at [licenses/lcars-original-MIT.txt](licenses/lcars-original-MIT.txt).

[NOTICE](NOTICE) records the original foundation and Herdr-derived components: the adapted native menu and its changes, generated API/editor companions, the Herdr PNG and cropped Pi mark. The complete [Herdr Apache-2.0 licence](licenses/Herdr-Apache-2.0.txt) is included, and the adapted menu carries a change notice. The approved software-notice work is complete; this does not assert exact provenance for every SVG or universal legal clearance.

Interface icons from Lucide and Feather. Full [Lucide ISC and Feather MIT notices](licenses/Lucide-ISC-Feather-MIT.txt) are included. Antonio is Copyright 2013 The Antonio Project Authors, under the [SIL Open Font License 1.1](mods/blitz-lcars/fonts/OFL.txt); this covers the fonts, not the whole package.

Pi, Herdr and other marks remain their owners' marks. Software and icon licences do not automatically grant trademark rights; no official endorsement or LCARS branding clearance is claimed. The user accepts the remaining icon risk; it is not an unresolved release decision.
