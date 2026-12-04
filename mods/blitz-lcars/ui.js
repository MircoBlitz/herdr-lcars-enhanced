import { div, svg } from "gpui-kit";
import { elementKey, elementStyle as resolveStyle, PALETTES_KEY, SLOTS_KEY, LEGACY_KEY, paletteType, updateSlot, defaultSlot } from "./palette-model.js";
import { run, openOverlay, spaces, shared, setShared, exec, checking, notify, window } from "herdr";

export const C = {
  chrome: "#151722", orange: "#b63c00", peach: "#a53f08", purple: "#7020a0",
  violet: "#5126a3", blue: "#006b80", gold: "#a84800", idle: "#593b85",
  dark: "#22222b", dim: "#ffffff", white: "#ffffff", red: "#b52238",
};
const CHILD_COLORS = [
  "#e8b6a3", "#bcb8e5", "#a9cee5", "#b6d9ba", "#e6c997", "#d8aed0",
  "#a5d5cf", "#e6b5bf", "#cbd7a4", "#c5b4db", "#afd0bf", "#d9c3aa",
];

// Identity, not position or selection: renames, reorders and focus keep the same hue.
export function defaultChildColor(type, identity, palette = CHILD_COLORS) {
  const key = elementKey(type, identity) ?? JSON.stringify([type, identity]);
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (Math.imul(hash, 31) + key.charCodeAt(i)) >>> 0;
  // Finalizer: similar ids (a created group's neighbours) land far apart on the wheel.
  hash = Math.imul(hash ^ (hash >>> 16), 2246822507) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 13), 3266489909) >>> 0;
  hash = (hash ^ (hash >>> 16)) >>> 0;
  return palette[hash % palette.length];
}
export const row = () => div().flex().flex_row().items_center().min_w(0);
export const col = () => div().flex().flex_col().min_h(0);
// Size-based fallback weight: >=19 → 800, >=16 → 700, >=14 → 600, otherwise 500.
const weight = size => size >= 19 ? 800 : size >= 16 ? 700 : size >= 14 ? 600 : 500;
export const text = (value, size = 14, color = C.white) => div()
  .font_family("Antonio").font_weight(weight(size)).text_size(size).line_height(1.1)
  .text_color(color).truncate().child(String(value));
export const icon = (name, size = 20) => svg(`mods/blitz-lcars/${name}.svg`).size(size).text_color(C.white).flex_shrink_0();
export function button(id, label, color, action, hint = label) {
  const control = row().id(id).h(22).px(8).gap(5).flex_shrink_0().bg(color)
    .text_color(C.white).cursor_pointer().accessibility_label(hint).tooltip(hint)
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .on_click((_e, cx) => { cx.stop_propagation(); action(); })
    .hover(el => el.opacity(0.82));
  return label ? control.child(text(label)) : control;
}
export { elementKey } from "./palette-model.js";
export function elementStyle(type, identity, fallback) {
  return resolveStyle(shared(PALETTES_KEY), shared(SLOTS_KEY), shared(LEGACY_KEY), type, identity, fallback);
}
async function choosePortableColor() {
  if (checking()) return null;
  const reasons = [];
  const windows = window()?.platform === "windows";
  const script = `$ErrorActionPreference = 'Stop'; Add-Type -AssemblyName System.Windows.Forms; $dialog = New-Object System.Windows.Forms.ColorDialog; $dialog.FullOpen = $true; if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { $color = $dialog.Color; '#{0:x2}{1:x2}{2:x2}' -f $color.R, $color.G, $color.B; $dialog.Dispose(); exit 0 }; $dialog.Dispose(); exit 1`;
  const candidates = windows
    ? ["powershell.exe", "pwsh"].map(command => [command, ["-NoProfile", "-STA", "-Command", script]])
    : [["zenity", ["--color-selection", "--show-palette"]], ["kdialog", ["--getcolor"]]];
  for (const [command, args] of candidates) {
    try {
      const result = await exec(command, args, { timeout: 600000 });
      if (result.code === 1) return null; // Cancel leaves the saved color unchanged.
      if (result.code !== 0) throw new Error(result.stderr || `${command} exited ${result.code}`);
      const value = result.stdout.trim();
      if (/^#[0-9a-f]{6}$/i.test(value)) return value.toLowerCase();
      const match = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i.exec(value);
      if (!windows && match) {
        const values = match.slice(1).map(Number);
        if (values.every(v => v <= 255)) return `#${values.map(v => v.toString(16).padStart(2, "0")).join("")}`;
      }
      throw new Error("Invalid color result");
    } catch (error) {
      reasons.push(`${command}: ${String(error)}`);
    }
  }
  notify({ title: "Color unchanged", body: `${windows ? "PowerShell with System.Windows.Forms is required." : "Zenity or KDialog is required."} ${reasons.join("; ")}`, level: "error" });
  return null;
}
function chooseElementColor(key, color, cx) {
  if (checking() || !key || !/^#[0-9a-f]{6}$/i.test(color)) return;
  const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) * 257);
  const script = `with timeout of 590 seconds\nreturn choose color default color {${rgb.join(", ")}}\nend timeout`;
  cx.spawn(async () => {
    try {
      if (window()?.platform !== "macos") {
        const chosen = await choosePortableColor();
        if (chosen) {
          const current = shared("blitz-lcars.element-colors");
          const map = current && typeof current === "object" && !Array.isArray(current) ? current : {};
          setShared("blitz-lcars.element-colors", { ...map, [key]: chosen });
        }
        return;
      }
      const result = await exec("/usr/bin/osascript", ["-e", script], { timeout: 600000 });
      if (result.code !== 0) {
        if (result.stderr.includes("-128")) return;
        throw new Error(result.stderr || "Native color chooser failed");
      }
      if (!/^\d{1,5},\s*\d{1,5},\s*\d{1,5}$/.test(result.stdout.trim())) throw new Error("Invalid native color result");
      const values = result.stdout.trim().split(/,\s*/).map(Number);
      if (values.length !== 3 || !values.every(v => Number.isInteger(v) && v >= 0 && v <= 65535)) throw new Error("Invalid native color result");
      const chosen = `#${values.map(v => Math.round(v / 257).toString(16).padStart(2, "0")).join("")}`;
      const current = shared("blitz-lcars.element-colors");
      const map = current && typeof current === "object" && !Array.isArray(current) ? current : {};
      setShared("blitz-lcars.element-colors", { ...map, [key]: chosen });
    } catch (error) {
      notify({ title: "Color unchanged", body: String(error), level: "error" });
    }
  });
}
// Working: native fading colour layers, white selection bar handled separately.
export function activityFill(height) {
  const radius = height / 2;
  return col().absolute().top(0).left(0).w(18).h(height).children([
    ["#ff1f4b", 9000], ["#ffb000", 13000], ["#37ff6e", 17000], ["#00c8ff", 21000], ["#a24bff", 25000],
  ].map(([color, period]) => div().absolute().top(0).left(0).w(18).h(height).rounded_l(radius).bg(color)
    .loop("opacity", { from: 0, to: 1, period, easing: "ease-in-out" })));
}
export function pillCap(id, status, color, height = 28, key = null, label = "element") {
  const signal = status === "working" || status === "blocked";
  const paletteKind = paletteType(key);
  const hint = paletteKind ? `Choose ${label} palette slot · Right-click to reset` : `Choose ${label} background in ${window()?.platform === "macos" ? "macOS picker" : window()?.platform === "windows" ? "Windows dialog" : "Zenity–KDialog"} · ${status ?? "idle"} · Right-click for Reset · 10-minute limit`;
  const cap = div().id(id).w(18).h(height).flex_shrink_0().rounded_l(height / 2).relative()
    .bg(status === "blocked" ? "#b09524" : color).when(status === "working", el => el.child(activityFill(height)))
    .role("button").cursor_pointer().accessibility_label(hint).tooltip(hint)
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .on_mouse_down("right", (_e, cx) => {
      cx.stop_propagation();
      if (!checking() && paletteKind) {
        const next = updateSlot(shared(SLOTS_KEY), key, defaultSlot(key));
        if (next) setShared(SLOTS_KEY, next);
        return;
      }
      if (!checking() && key) openOverlay({ mod: "blitz-lcars-color-picker", kind: "dialog", width: 420, height: 320,
        props: { elementKey: key, label, color } });
    })
    .on_click((_e, cx) => {
      cx.stop_propagation();
      if (checking()) return;
      if (paletteKind) openOverlay({ mod: "blitz-lcars-color-picker", kind: "dialog", width: 0.24, height: 0.62,
        props: { mode: "slots", elementKey: key, label } });
      else chooseElementColor(key, color, cx);
    });
  return signal ? cap.loop("opacity", { from: 0.4, to: 1, period: 3600, easing: "ease-in-out" }) : cap;
}
export function newMenu(space) {
  openOverlay({ mod: "installed-agents-menu", kind: "popup", width: 300, height: 340,
    props: { space: space ?? spaces().find(s => s.active)?.id } });
}
export function panel(name) { run("layout.toggle", { id: `blitz-${name}` }); }
