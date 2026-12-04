import { View, svg } from "gpui-kit";
import { panes, spaces, agents, props, run, checking, window } from "herdr";
import { C, row, text, iconButton, pillCap, elementStyle, elementKey } from "./ui.js";
import { paneTelemetry, directoryLabel } from "./telemetry.js";
import { readable } from "./palette-model.js";

export default class PaneHeader extends View {
  updateClock(cx, running) {
    if (checking()) return;
    if (!running) {
      this.clock?.cancel();
      this.clock = null;
    } else if (!this.clock) {
      this.clock = cx.timer.every(1000, cx => {
        const telemetry = this.observe();
        this.updateClock(cx, telemetry.running);
        if (window()?.visible) cx.notify();
      });
    }
  }

  close() {
    this.clock?.cancel();
    this.clock = null;
  }

  observe(pane = panes().find(p => p.pane === props()?.pane)) {
    this.totals ??= {};
    return paneTelemetry(pane, agents(), Date.now(), this.totals);
  }

  render(cx) {
    const id = props()?.pane;
    const pane = panes().find(p => p.pane === id);
    const telemetry = this.observe(pane);
    this.updateClock(cx, telemetry.running);
    const active = pane?.focused ?? false;
    const workspace = active ? spaces().find(space => space.tabs.some(tab => tab.id === pane?.tab)) : null;
    const colorType = workspace ? "space" : "pane";
    const colorId = workspace ? workspace.id : pane?.pane;
    const style = elementStyle(colorType, colorId, active ? C.orange : C.idle);
    const color = style.background;
    const ink = style.foreground;
    const field = (id, value, background, hint, fromStart = false) => row().id(id).h(28).min_w(0).overflow_hidden().px(8)
      .bg(background).tooltip(hint).accessibility_label(hint)
      .child(text(value, 15, readable(background)).min_w(0).when(fromStart, el => el.text_ellipsis_start()));
    const isPi = pane?.program?.key === "pi" || pane?.app === "pi";
    const automaticTitle = pane?.title?.replace(/^π\s*/, "") || pane?.app || pane?.program?.name || pane?.mod || "Pane";
    const title = pane?.name ?? automaticTitle;
    const target = action => { if (pane) action(pane.pane); };
    const action = (name, icon, hint, tint, command, args = {}) => iconButton(name, icon, active ? tint : C.idle,
      () => target(pane => run(command, { pane, ...args })), hint);
    return row().size_full().gap(3).px(3).bg("#000000")
      .child(pillCap("pane-status-cap", pane?.status, color, 28, elementKey(colorType, colorId), workspace ? `workspace ${workspace.name}` : `pane ${pane?.name ?? pane?.title ?? "Pane"}`))
      .child(row().id("pane-title").h(28).flex_1().min_w(0).overflow_hidden().gap(4).bg("#000000").cursor_pointer()
        .accessibility_label(`Focus ${pane?.name ?? pane?.title ?? "pane"}`)
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click((_e, cx) => { cx.stop_propagation(); target(pane => run("pane.focus", { pane })); })
        .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); target(pane => run("pane.rename", { pane })); })
        .child(row().h_full().flex_1().min_w(0).overflow_hidden().bg(color)
          .child(row().h_full().min_w(0).max_w("45%").px(6).gap(6).tooltip(title)
            .children(isPi ? [svg("icons/pi.svg").size(22).text_color(ink).flex_shrink_0().accessibility_label("Pi")] : [])
            .child(text(title, 16, ink).min_w(0)))
          .children(pane?.terminal ? [
            row().w(4).h_full().flex_shrink_0().bg("#000000"),
            field("pane-directory", directoryLabel(pane.cwd), C.blue,
              `Current directory: ${pane.cwd ?? "unavailable"}`, true).max_w("65%"),
            row().w(4).h_full().flex_shrink_0().bg("#000000"),
          ] : []))
        .children(pane?.terminal && (telemetry.branch || telemetry.isAgent) ? [
          row().min_w(0).max_w("60%").flex_shrink_1().overflow_hidden().justify_end().gap(4)
            .children(telemetry.branch ? [field("pane-branch", `GIT: ${telemetry.branch}`, C.idle,
              `Branch: ${telemetry.branch}`).flex_shrink_1()] : [])
            .children(telemetry.isAgent ? [
              field("pane-working", `WORKING ${telemetry.working ?? "—"}`, C.green,
                "Approximate cumulative WORKING time observed while this pane is open, including hidden tabs. Earlier phases are not reconstructed; app/mod reload resets totals.").flex_shrink_0(),
              field("pane-waiting", `WAITING ${telemetry.waiting ?? "—"}`, C.yellow,
                "Approximate cumulative WAITING time (blocked for input) observed while this pane is open, including hidden tabs. Earlier phases are not reconstructed; app/mod reload resets totals.").flex_shrink_0(),
            ] : []),
        ] : []))
      .child(action("split-right", "split-right", "Split this pane right — new terminal", C.blue, "pane.split", { direction: "right" }))
      .child(action("split-down", "split-down", "Split this pane down — new terminal", C.blue, "pane.split", { direction: "down" }))
      .child(action("zoom", pane?.zoomed ? "collapse" : "expand",
        pane?.zoomed ? "Unzoom this pane — restore all panes" : "Zoom this pane — hide other panes temporarily", C.blue, "pane.zoom"))
      .child(action("close", "close", pane?.terminal ? "Close this pane and end its terminal" : "Close this mod pane", C.red, "pane.close").rounded_r(4));
  }
}
