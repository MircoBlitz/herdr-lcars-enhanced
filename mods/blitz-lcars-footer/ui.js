import { div } from "gpui-kit";
import { elementStyle as resolveStyle, PALETTES_KEY, SLOTS_KEY, LEGACY_KEY } from "./palette-model.js";
import { shared } from "herdr";
export function elementStyle(type, identity, fallback) {
  return resolveStyle(shared(PALETTES_KEY), shared(SLOTS_KEY), shared(LEGACY_KEY), type, identity, fallback);
}
export function elementColor(type, identity, fallback) {
  return elementStyle(type, identity, fallback).background;
}
export const C = { chrome: "#151722", white: "#ffffff", orange: "#b63c00", peach: "#a53f08", purple: "#7020a0", violet: "#5126a3", blue: "#006b80", gold: "#a84800", red: "#b52238", green: "#18713b", yellow: "#806600" };
export const row = () => div().flex().flex_row().items_center().min_w(0);
// Size-based fallback weight: >=19 → 800, >=16 → 700, >=14 → 600, otherwise 500.
const weight = size => size >= 19 ? 800 : size >= 16 ? 700 : size >= 14 ? 600 : 500;
export const text = (value, size = 14, color = C.white) => div()
  .font_family("Antonio").font_weight(weight(size)).text_size(size).line_height(1.1)
  .text_color(color).truncate().child(String(value));
// Only this empty background layer breathes; sibling labels stay opaque.
export function signalBackground(id, color) {
  return div().id(id).absolute().inset_0().bg(color)
    .loop("opacity", { from: 0.4, to: 1, period: 3600, easing: "ease-in-out" });
}
export function button(id, label, color, action, hint = label) {
  return row().id(id).h(22).px(8).gap(5).flex_shrink_0().bg(color)
    .text_color(C.white).cursor_pointer().accessibility_label(hint).tooltip(hint)
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .on_click((_e, cx) => { cx.stop_propagation(); action(); })
    .hover(el => el.opacity(0.82)).child(text(label));
}
