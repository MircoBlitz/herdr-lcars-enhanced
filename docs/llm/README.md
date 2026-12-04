# LCARS Enhanced — entry and setup

- Human sources: [root README](../../README.md), [documentation index](../README.md).
- Detailed behavior, palettes, maintenance, acceptance: [RECIPE](RECIPE.md).
- Existing local/remote terminal → new pane in current local workspace: [LCARS Mirror](mirroring.md). Native Herdr/Core; no file deployment/backup, custom engine or new button.
- Source of truth: this repository. Change here; deploy project → Herdr config only. Six custom mods; no sessions/personal state bundled. Public screenshots: [Main View — Spaces](../screenshots/main-view.png), [Agents](../screenshots/agents.png), full-window4112×2580 PNGs, lead privacy-reviewed. Root preview.png remains byte-identical to screenshots/main-view.png for native gallery packaging. Fictional DISPLAY labels/paths; actual live agents/statuses + real mirrored Docker terminal. Additional [Palette image](../screenshots/palette.png): real native English palette capture composited onto existing anonymized Spaces screenshot; not single full-window capture. Spaces/Agents unchanged; no screenshot/demo mode shipped. Native `layouts/blitz-lcars.svg` remains layout-picker illustration.
- Prerequisites: Herdr installed, started once; `herdr-app` on PATH. Shipped `files`, `changes`, `worktree`, `workspace-chrome`, `mods/workspace-chrome/branch.svg`, built-in program icons remain external.
- Other-user install: read RECIPE + every file; disclose local Git/group-creation/legacy-colour program execution and native `hc machine ls --json` status reads. No custom direct network requests or remote Git execution. Never overwrite existing layout/mod names. Check every source name before copy; stop on collision or agent-assist full rename of layout/mod paths, layout mod references and internal `mods/<name>/` paths. Backup alone does not permit overwrite.
- App root: `HERDR_APP_HOME` when set; otherwise `~/.config/herdr-app`. Copy and switch in same app environment. Commands below document installation; execute only with installation authorization. No Herdr/helper installation included.

## Enhanced overview

- Human explanation: [What makes it Enhanced?](../../README.md#what-makes-it-enhanced); [annotated image](../screenshots/enhanced-features.png). Eight callouts on anonymized Spaces screenshot; grey veil, highlighted native UI, English captions/arrows. Status swatches illustrative; still image, no pulse animation. Mirror source workspace + target pane highlighted together.
- Machine/group/linked-worktree hierarchy; fold/unfold related work.
- Pane context: cwd + optional known Git branch.
- Pane WORKING/WAITING: approximate observed totals, not exact runtime; app/mod reload reset. Working rainbow; needs-attention white pulse throughout pane/sidebar/tab caps.
- Footer REMOTES: global configured-remote health. WORK TIME: observed working sum across agents/machines; parallel additive; app/mod reload reset.
- Colour link: workspace → FIRST tab + FOCUSED pane, background/text. Later tabs/unfocused panes independent.
- Three editable palettes: machine/group/workspace, each twelve backgrounds + shared text colour.
- Spaces hierarchy ↔ Agents status-grouped overview.
- Mirror existing local/remote terminal → active LOCAL workspace; same terminal/input/output. Native Herdr/Core, not layout-owned engine; terminal-backed panes only. [Mirror guide](../mirroring.md).

## Tell your agent

- Human copy-ready instruction: [Tell your agent](../../README.md#tell-your-agent). Herdr already installed/started once. Read `~/.config/herdr-app/AGENTS.md`, then add `https://github.com/MircoBlitz/herdr-lcars-enhanced`; nonempty HERDR_APP_HOME → read AGENTS.md in effective root instead.
- Before deployment: read RECIPE/package files; disclose local execution/native status reads; check every incoming layout/mod name; stop collisions, never overwrite existing names; preserve personal config/sessions/state. [Manual install](../../README.md#deploy-to-herdr); no installer package/npm step.

## macOS/Linux — Fish, repository cwd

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

## Windows — PowerShell, repository cwd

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

- After successful copy: from repo run `herdr-app check mods/<name>` for each six mod directories. All pass → same environment `herdr-app do layout.switch --name blitz-lcars`. Renamed package → adapt check/switch names too.
- WSL mode: Windows app/config, Linux terminals/file paths. Copy on Windows host, not guest home. Chooser remains Windows.
- Recommendations, not cross-platform tested installer. Collision check assumes unchanged destination during copy. Stop after copy errors; switch only after successful copy and six checks. Deletes nothing. Settings, keys, sessions untouched. Personal groups/colours/order not transferred.
- Fonts: bundled Antonio Regular/SemiBold/Bold + `mods/blitz-lcars/fonts/OFL.txt`; Herdr loads mod fonts. Layout selects JetBrains Mono terminals, Geist general UI; custom labels Antonio. Actual font availability/settings affect rendering.
- Footer left: SETTINGS → ADD MACHINE → COLOUR PALETTE, total300px, widths92/96/104 + two4px gaps. ADD MACHINE runs app.settings section=machines; no duplicate sidebar button. Settings label starts at left rail's right edge; shared settings hover unchanged.
- Footer COLOUR PALETTE: machine/group/workspace palettes, each twelve exact `#RRGGBB` backgrounds + one text colour. Apply validates all before save; invalid input saves nothing. Close discards unapplied drafts. Editor window fractions .52×.62; slot chooser .24×.62; scrollable content.
- Machine/group/workspace cap click: matching twelve-slot chooser; selection saves/closes immediately. Right-click cap or Reset to default: identity-derived default slot. Existing custom hex retained until slot selection/reset. Slot edit updates all users; foreground applies palette-wide. Workspace background/text → first tab/focused pane; machine → footer. Shared state persists; user checks contrast, no colour adjustment.
- Legacy chooser only later tabs/unfocused panes/independently coloured agents: macOS `osascript`; Windows `powershell.exe` → `pwsh`, WinForms STA; Linux `zenity` → `kdialog`. Helpers required externally, not by palette dialogs. Ten-minute limit; cancel preserves state; helper failures Color unchanged. Legacy cap right-click Choose/Reset/Close.
- Naming/colour: explicit tab name wins; first unnamed tab uses workspace name. First-tab/focused-pane background/text use workspace; later tabs/unfocused panes independent. Right-click workspace/tab/pane text renames; groups inline.
- Window controls only with `window().buttons`. Commands default label: macOS `⌘⇧P COMMANDS`, others `CTRL+SHIFT+P COMMANDS`; not actual configured binding.
- Evidence: six project mods passed initial-load `herdr-app check`, macOS Herdr0.1.20; installed-agents-menu checking guard removed former async HostModule warning. All JS syntax checks + executed helper/mock tests passed. Native Git fixtures ordinary/separate/linked/submodule-style admin directory passed; no full submodule registration. Remote failure transitions mocked; full live connection-failure mutation testing not claimed. Local macOS palette acceptance: both dialog sizes, 3×12 backgrounds + foreground, Close discard, invalid `#XYZ123` rejection on Apply, workspace slot/text → first tab/focused pane, machine → footer, group reset, persistence after a Herdr restart. Names/animations/controls unchanged. Static correctness review: no findings. Linux/Windows/WSL runtime unverified. Mirror: existing remote Docker terminal → right local macOS pane verified. Through local mirror host: verify source readiness → printf explanation of same-terminal/shared-output/shared-input → shell read held for photos → Enter → subsequent local read confirms source shell prompt. Narrow shared-output/source-input evidence; observe/detach/reconnect/arbitrary workloads untested. Mirror remains open; see Mirror guide.
- Implemented palette defaults: [design/palette-preview.html](../../design/palette-preview.html). HTML reference, not native dialog.
- Top right: no space/machine text; Herdr PNG28×28 centred in same-bg endcap56×28 after Changes/platform controls. Sidebar machine/group/Ungrouped uppercase display-only; local THIS COMPUTER. Selected agents same white3px baseline/native marquee as spaces. Platform window buttons retained.
- Pane header32/internal28; title16/info15. Own terminal/agent only. Full cwd suffix ≤48 Unicode including leading ellipsis; full-path tooltip; optional GIT branch. Agent WORKING/WAITING simultaneously visible, independent approximate observed totals, total minutes:ss m; idle/done retain; shell/mod no agent times. Blocked status caps white pulse across panes/sidebar/top tabs; working rainbow retained.
- Footer REMOTES global all configured scope, hidden without remotes. Native hc machine ls5s minimum interval, one in-flight request, visible-window refresh; status read only, no connection mutation. Unknown/errors not fake reconnect. Adjacent WORK TIME global observed working-only sum, parallel additive, ended retained, hours:mm:ss h. Counters memory-only, app/mod reload reset, no history reconstruction; small sampling gaps accepted. Hidden copies count without redraw; honest tooltips.
- Files/Changes framed native/read-only intended. Bare panels rejected/out of scope; no editable-viewer backlog or broader chooser redesign. Palette copies/native sandbox + active custom hex intentionally retained; dead controls.js/rainbow.svg/unused helpers removed.
- Repository: [MircoBlitz/herdr-lcars-enhanced](https://github.com/MircoBlitz/herdr-lcars-enhanced). Native contract + [gallery](https://herdr.dev/gallery/#share): public GitHub topic `herdr-layout`; layouts/<name>.json + mods + RECIPE + real preview.png. No mandatory extra logo/npm/package manifest found. Spaces/Agents unchanged; additional Palette image = accepted composite described above. No real records/IDs/state/actions changed for screenshots. .pi/ + .pi-tmp/ Git-ignored, excluded from publication; no personal config bundled.
- Credits: thank Josef Kuepker for [original LCARS foundation](https://github.com/jkuepker/herdr-layouts/tree/main/lcars); extended/developed further, no independent-rewrite claim. Six modules, machine/workspace hierarchies, editable palettes, pane/footer telemetry. Public/display name LCARS Enhanced; internal paths/mod IDs/shared keys remain blitz-lcars. [Original MIT](https://github.com/jkuepker/herdr-layouts/blob/main/LICENSE), Copyright (c) 2026 Josef Kuepker, preserved in [full notice](../../licenses/lcars-original-MIT.txt).
- Acknowledgement: “Interface icons from Lucide and Feather.” Full [Lucide ISC + Feather MIT notice](../../licenses/Lucide-ISC-Feather-MIT.txt) copied exactly from native icons/LICENSE-Lucide.txt. Antonio Copyright 2013 The Antonio Project Authors; [SIL OFL1.1](../../mods/blitz-lcars/fonts/OFL.txt), fonts only. No exact tracing claim for every packaged SVG. Pi/Herdr/other marks remain owners' marks; glyph licences do not blanket-license brands. No automatic trademark rights, official endorsement or LCARS clearance.
- Licence: user selected [MIT](../../LICENSE) for extensions, Copyright (c) 2026 LCARS Enhanced contributors; original Josef Kuepker copyright retained. Third-party code/fonts/icons retain respective licences/notices.
- Approved software-notice work complete: [NOTICE](../../NOTICE) records original foundation, adapted native menu/changes, generated companions, Herdr PNG + cropped Pi provenance. Complete [Herdr Apache-2.0 licence](../../licenses/Herdr-Apache-2.0.txt) included; adapted installed-agents-menu main.js carries change notice. No exact tracing claim for every SVG/universal legal clearance. User accepts remaining icon risk; keep icons, not unresolved blocker.
