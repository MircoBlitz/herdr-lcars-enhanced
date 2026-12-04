import { View, div } from "gpui-kit";
import { InputState, Input } from "gpui-base";
import { PALETTES_KEY, SLOTS_KEY, LEGACY_KEY, TYPES, record, hex, palette, paletteType, elementStyle, updateSlot, defaultSlot } from "./palette-model.js";

const titles = { machine: "MACHINES", group: "GROUPS", space: "WORKSPACES" };
const column = () => div().flex().flex_col().min_h(0);
const row = () => div().flex().flex_row().items_center().min_w(0);
const control = (id, label, action) => row().id(id).role("button").h(32).px(12).justify_center()
  .bg("#303340").text_color("#FFFFFF").cursor_pointer().accessibility_label(label)
  .hover(el => el.opacity(0.82))
  .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
  .on_click((_e, cx) => { cx.stop_propagation(); action(cx); }).child(label);
import { props, shared, setShared, checking, closeOverlay, exec, window, notify } from "herdr";
import { COLOR_MAP_KEY, validKey, normalizeHex, resolveColor, updateColor, hexToRgb, rgbToHex } from "./colors.js";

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

export default class ColorPicker extends View {
  init() {
    this.busy = false;
    this.error = "";
    this.fields = [];
    if (props()?.mode === "editor") {
      for (const type of TYPES) {
        const colors = palette(shared(PALETTES_KEY), type);
        this.fields.push(...[...colors.backgrounds, colors.foreground].map((value, index) => {
          const state = InputState.new({ value, placeholder: "#RRGGBB" });
          state.on("change", (_e, cx) => { this.error = ""; cx.notify(); });
          return { type, index, state };
        }));
      }
      this.fields[0].state.focus();
    }
  }
  close() {
    for (const field of this.fields) { field.state.blur(); field.state.release(); }
    this.fields = [];
  }
  dismiss() { if (props()?.overlay) closeOverlay(props().overlay); }
  selectSlot(slot, cx) {
    if (checking()) return;
    const next = updateSlot(shared(SLOTS_KEY), props()?.elementKey, slot);
    if (!next) { this.error = "Saved slot data is unreadable; no changes made."; cx.notify(); return; }
    setShared(SLOTS_KEY, next);
    this.dismiss();
  }
  savePalettes(cx) {
    if (checking()) return;
    const invalid = this.fields.find(field => !hex(field.state.value()));
    if (invalid) {
      this.error = `${titles[invalid.type]} · ${invalid.index === 12 ? "Foreground" : "Slot " + (invalid.index + 1)}: enter #RRGGBB. Nothing saved.`;
      invalid.state.focus(); cx.notify(); return;
    }
    const current = shared(PALETTES_KEY);
    if (current != null && (typeof current !== "object" || Array.isArray(current))) {
      this.error = "Saved palette data is unreadable; no changes made."; cx.notify(); return;
    }
    const next = { ...record(current) };
    for (const type of TYPES) {
      const fields = this.fields.filter(field => field.type === type);
      next[type] = { ...record(next[type]), backgrounds: fields.slice(0, 12).map(field => hex(field.state.value())),
        foreground: hex(fields[12].state.value()) };
    }
    setShared(PALETTES_KEY, next);
    this.error = "Applied. All elements using these slots now share the new colours.";
    cx.notify();
  }
  renderPalettes(context) {
    const editor = context.mode === "editor";
    const type = paletteType(context.elementKey);
    const body = row().items_start().gap(16).flex_1().min_h(0);
    for (const kind of editor ? TYPES : type ? [type] : []) {
      const colors = palette(shared(PALETTES_KEY), kind);
      const section = column().flex_1().min_w(0).gap(6)
        .child(div().child(titles[kind]));
      const style = editor ? null : elementStyle(shared(PALETTES_KEY), shared(SLOTS_KEY), shared(LEGACY_KEY),
        kind, JSON.parse(context.elementKey)[1], "#151722");
      for (let index = 0; index < (editor ? 13 : 12); index++) {
        const field = editor ? this.fields.find(field => field.type === kind && field.index === index) : null;
        const background = index === 12 ? colors.foreground : colors.backgrounds[index];
        const draft = field ? hex(field.state.value()) : background;
        const label = index === 12 ? "Text colour" : `${String(index + 1).padStart(2, "0")} ${colors.names[index]}`;
        if (editor) {
          section.child(row().h(32).gap(6).flex_shrink_0()
            .child(div().w(24).h(24).flex_shrink_0().bg(draft ?? "#303340").border_1().border_color(draft ? "#A7B3C5" : "#FF6666"))
            .child(div().w(108).text_size(14).truncate().child(label))
            .child(Input.new(field.state).h(30).flex_1().min_w(0).px(4).text_size(14).bg("#22222B").text_color("#FFFFFF")));
        } else {
          section.child(control(`slot-${kind}-${index}`, `${label} · ${background}${style.slot === index ? " ✓" : ""}`,
            cx => this.selectSlot(index, cx)).h(32).bg(background).text_color(colors.foreground));
        }
      }
      if (!editor && style.custom) section.child(div().text_size(14).child(`Custom ${style.background} retained until you choose a slot.`));
      body.child(section);
    }
    return column().id("palette-dialog").size_full().gap(12).p(16).bg("#151722").text_color("#FFFFFF")
      .font_family("Antonio").font_weight(600).text_size(16)
      .child(div().child(editor ? "COLOUR PALETTE" : `PALETTE · ${context.label ?? type ?? "Element"}`))
      .child(div().text_size(14).child(editor ? "12 backgrounds + one text colour per palette. Exact colours; check contrast before applying." : "Choose a shared colour slot. Right-click a cap to restore its default."))
      .child(div().flex_1().min_h(0).overflow_y_scrollbar().child(body))
      .child(div().text_size(14).child(this.error))
      .child(row().gap(8)
        .children(editor ? [control("apply-palettes", "Apply", cx => this.savePalettes(cx))] :
          type ? [control("default-slot", "Reset to default", cx => this.selectSlot(defaultSlot(context.elementKey), cx))] : [])
        .child(control("close-palettes", "Close", () => this.dismiss())));
  }
  finish(color) {
    if (checking() || !validKey(props()?.elementKey)) return;
    setShared(COLOR_MAP_KEY, updateColor(shared(COLOR_MAP_KEY), props().elementKey, color));
    if (props()?.overlay) closeOverlay(props().overlay);
  }
  choose(cx) {
    const context = props() ?? {};
    if (checking() || this.busy || !validKey(context.elementKey)) return;
    const initial = resolveColor(shared(COLOR_MAP_KEY), context.elementKey, normalizeHex(context.color) ?? "#b63c00");
    const rgb = hexToRgb(initial).map(v => v * 257);
    const script = `with timeout of 590 seconds\nreturn choose color default color {${rgb.join(", ")}}\nend timeout`;
    this.busy = true;
    this.error = "";
    cx.notify();
    cx.spawn(async cx => {
      try {
        if (window()?.platform !== "macos") {
          const chosen = await choosePortableColor();
          if (chosen) this.finish(chosen);
          return;
        }
        const result = await exec("/usr/bin/osascript", ["-e", script], { timeout: 600000 });
        if (result.code !== 0) {
          if (!result.stderr.includes("-128")) throw new Error(result.stderr || "Native color chooser failed");
          return;
        }
        if (!/^\d{1,5},\s*\d{1,5},\s*\d{1,5}$/.test(result.stdout.trim())) throw new Error("Invalid native color result");
        const values = result.stdout.trim().split(/,\s*/).map(Number);
        if (values.length !== 3 || !values.every(v => Number.isInteger(v) && v >= 0 && v <= 65535)) throw new Error("Invalid native color result");
        this.finish(rgbToHex(values.map(v => v / 257)));
      } catch (error) {
        this.error = `Color unchanged: ${String(error)}`;
      } finally {
        this.busy = false;
        cx.notify();
      }
    });
  }
  render() {
    const context = props() ?? {};
    if (context.mode === "editor" || paletteType(context.elementKey)) return this.renderPalettes(context);
    const valid = validKey(context.elementKey);
    const chooser = window()?.platform === "macos" ? "macOS picker" : window()?.platform === "windows" ? "Windows dialog" : "Zenity–KDialog";
    const button = (id, label, action, enabled = true) => div().id(id).role("button").h(32).px(12)
      .flex().items_center().justify_center().rounded(4).bg(enabled ? "#5126a3" : "#303340")
      .text_color("#ffffff").cursor_pointer().accessibility_label(label).disabled(!enabled)
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => { cx.stop_propagation(); if (enabled) action(cx); }).child(label);
    return div().id("color-picker").size_full().flex().flex_col().gap(12).p(16).bg("#151722")
      .font_family("Antonio").font_weight(700).text_size(16).text_color("#ffffff")
      .child(div().child(`BACKGROUND · ${context.label ?? "Element"}`).truncate())
      .child(div().child(`Use the native ${chooser} color chooser. Your chosen background stays exact.`))
      .child(div().child("Selection limited to 10 minutes. Cancel leaves the saved color unchanged."))
      .child(div().child(this.busy ? `${chooser} color chooser open…` : this.error))
      .child(div().flex_1())
      .child(button("choose-native-color", `Choose in ${chooser}…`, cx => this.choose(cx), valid && !this.busy))
      .child(button("reset-color", "Reset", () => this.finish(null), valid && !this.busy))
      .child(button("cancel-color", "Close", () => { if (context.overlay) closeOverlay(context.overlay); }, !this.busy));
  }
}
