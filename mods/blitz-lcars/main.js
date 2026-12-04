import { View, div, svg, image } from "gpui-kit";
import { spaces, panes, run, window as appWindow } from "herdr";

import { C, row, col, text, icon, button, pillCap, elementStyle, elementKey, newMenu, panel, defaultChildColor } from "./ui.js";

export default class TopBar extends View {
  render() {
    const space = spaces().find(s => s.active);
    const allPanes = panes();
    const logo = col().w(300).h(44).flex_shrink_0().relative().bg(C.orange).rounded_tl(24)
      .child(row().absolute().right(10).top(0).h(28).gap(10)
        .child(button("search", "", C.orange, () => run("app.palette"), "Search commands").px(0).child(icon("search")))
        .child(button("sidebar", "", C.orange, () => run("layout.toggle", { id: "blitz-sidebar" }), "Toggle sidebar").px(0).child(icon("sidebar")))
        .child(text("LCARS ENHANCED", 20)))
      .child(div().absolute().left(36).right(0).top(28).bottom(0).bg(C.chrome).rounded_tl(10));
    const tabs = row().h(28).gap(4).flex_shrink_0().children((space?.tabs ?? []).map(tab => {
      const pane = allPanes.find(p => p.tab === tab.id);
      const title = tab.named ? tab.name : tab.index === 1 ? space.name : pane?.app ?? pane?.program?.name ?? tab.name;
      const colorType = tab.index === 1 ? "space" : "tab";
      const colorId = tab.index === 1 ? space.id : tab.id;
      const style = elementStyle(colorType, colorId, tab.index === 1
        ? undefined : defaultChildColor("tab", tab.id));
      const color = style.background;
      const ink = style.foreground;
      const isPi = pane?.program?.key === "pi" || pane?.app === "pi";
      return row().id(`tab-${tab.id}`).h(28).gap(3).cursor_pointer()
        .accessibility_label(`Select tab ${tab.index}: ${title}`)
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click((_e, cx) => { cx.stop_propagation(); run("tab.select", { id: tab.id }); })
        .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); run("tab.rename", { id: tab.id }); })
        .child(pillCap(`tab-cap-${tab.id}`, tab.status, color, 28, elementKey(colorType, colorId), tab.index === 1 ? `workspace ${space.name}` : `tab ${title}`))
        .child(row().relative().h(28).min_w(93).px(12).gap(12).bg(color)
          .when(tab.active, el => el.child(div().absolute().bottom(0).left(0).right(0).h(3).bg(C.white).overflow_hidden()
            .child(image("mods/blitz-lcars/marquee.svg").absolute().top(0).left(0).w(480).h(3)
              .loop("left", { from: -480, to: 0, period: 80000, easing: "linear" }))))
          .child(text(String(tab.index).padStart(2, "0"), 17, ink))
          .child(isPi ? svg("mods/blitz-lcars/pi-tight.svg").size(22).text_color(ink).flex_shrink_0().accessibility_label("Pi") : text(title, 17, ink))
          .children(isPi && (tab.named || tab.index === 1) ? [text(title, 17, ink)] : []))
        .child(button(`close-${tab.id}`, "", C.red,
          () => run("tab.close", { id: tab.id }), "Close tab (ends its terminals)")
          .w(28).h(28).px(0).justify_center().rounded_r(4)
          .child(svg("mods/blitz-lcars-pane/close.svg").size(18).text_color(C.white).flex_shrink_0()));
    }));
    const controls = row().h(28).gap(4).flex_1().min_w(0)
      .child(button("new-tab", "", C.orange, () => newMenu(space?.id), "New terminal or installed agent").h(28).w(36).px(0).gap(0).justify_center().rounded(4).child(icon("plus", 20)))
      .child(row().h(28).flex_1().min_w(0).bg(C.violet))
      .child(button("files", "FILES", C.blue, () => panel("files"), "Toggle native Files panel").h(28))
      .child(button("changes", "CHANGES", C.blue, () => panel("changes"), "Toggle native Changes panel").h(28));
    const system = appWindow();
    if (system?.buttons) {
      controls.child(button("minimize", "−", C.violet, () => run("window.minimize"), "Minimize window").h(28))
        .child(button("maximize", system.maximized ? "▣" : "□", C.violet, () => run("window.maximize"), "Maximize or restore window").h(28))
        .child(button("window-close", "×", C.orange, () => run("window.close"), "Close window").h(28));
    }
    controls.child(row().h(28).w(56).justify_center().bg(C.violet).rounded_r(16).flex_shrink_0()
      .child(image("mods/blitz-lcars/herdr.png").size(28).flex_shrink_0().accessibility_label("Herdr")));
    return row().size_full().items_start().gap(4).bg(C.chrome).child(logo)
      .child(row().flex_1().min_w(0).items_start().gap(4)
        .child(row().max_w("65%").overflow_x_scroll().child(tabs)).child(controls));
  }
}
