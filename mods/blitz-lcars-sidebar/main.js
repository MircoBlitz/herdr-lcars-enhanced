import { View, div, svg, image } from "gpui-kit";
import { InputState, Input } from "gpui-base";
import { spaces, agents, panes, machines, run, exec, notify, checking, setAgentOrder, shared, setShared, window } from "herdr";
import { C, row, col, text, icon, button, pillCap, elementStyle, elementColor, elementKey, programIcon, agentLabel } from "./ui.js";

const GROUPS_KEY = "blitz-lcars.sidebar-groups";
const TREES_KEY = "blitz-lcars.worktree-order";
const FOLDS_KEY = "blitz-lcars.worktree-expanded";
// Match stock spaces: first terminal's live cwd, else the space's folder.
function placeKey(space, allPanes) {
  const tabs = new Set((space.tabs ?? []).map(tab => tab.id));
  const cwd = allPanes.find(pane => tabs.has(pane.tab) && pane.cwd)?.cwd || space.folder;
  return JSON.stringify([space.machine ?? null, cwd]);
}
function readMap(key) {
  const value = shared(key);
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
// Pure presentation graph. No native space order/focus/session changes.
export function bundles(allSpaces, allPanes, identities, siblingOrders) {
  const mains = new Map(), children = new Map(), parent = new Map(), linked = new Set();
  const info = space => identities.get(placeKey(space, allPanes))?.info;
  for (const space of allSpaces) {
    const git = info(space);
    if (git && !git.linked && !mains.has(git.repo)) mains.set(git.repo, space.id);
  }
  for (const space of allSpaces) {
    const git = info(space), main = git?.linked ? mains.get(git.repo) : null;
    if (git?.linked) linked.add(space.id);
    if (!main) continue; // Missing main/unknown repo: retain ordinary visible row.
    parent.set(space.id, main);
    if (!children.has(main)) children.set(main, []);
    children.get(main).push(space);
  }
  for (const [main, kids] of children) {
    const order = uniqueIds(siblingOrders[main]);
    const byId = new Map(kids.map(space => [space.id, space]));
    children.set(main, [...order.map(id => byId.get(id)).filter(Boolean), ...kids.filter(space => !order.includes(space.id))]);
  }
  return { children, parent, linked };
}
// Main membership wins even if old storage assigns a child to another group.
// Projection only: absent IDs and original group names/order remain retained.
export function bundleGroups(data, graph) {
  const strip = ids => ids.filter(id => !graph.parent.has(id));
  const expand = ids => ids.flatMap(id => [id, ...(graph.children.get(id) ?? []).map(space => space.id)]);
  return { ...data, groups: data.groups.map(group => ({ ...group, spaces: expand(strip(group.spaces)) })),
    ungrouped: expand(strip(data.ungrouped)) };
}

const machineKey = machine => JSON.stringify(machine ?? null);
const uniqueIds = value => Array.isArray(value) ? [...new Set(value.filter(id => typeof id === "string" && id))] : [];

// Read normalization never writes: offline machines and absent workspaces remain retained.
export function readGroups(value = shared(GROUPS_KEY)) {
  const result = { machines: {} };
  const source = value?.machines;
  if (!source || typeof source !== "object" || Array.isArray(source)) return result;
  for (const [key, machine] of Object.entries(source)) {
    if (!machine || typeof machine !== "object") continue;
    const seen = new Set(), groups = [], ids = new Set();
    for (const group of Array.isArray(machine.groups) ? machine.groups : []) {
      if (!group || typeof group.id !== "string" || !group.id || ids.has(group.id)) continue;
      ids.add(group.id);
      const members = uniqueIds(group.spaces).filter(id => { if (seen.has(id)) return false; seen.add(id); return true; });
      groups.push({ id: group.id, name: typeof group.name === "string" ? group.name : "Group", collapsed: group.collapsed === true, spaces: members });
    }
    result.machines[key] = { collapsed: machine.collapsed === true, groups,
      ungrouped: uniqueIds(machine.ungrouped).filter(id => !seen.has(id)) };
  }
  return result;
}
function machineGroups(state, machine) {
  return state.machines[machineKey(machine)] ?? { collapsed: false, groups: [], ungrouped: [] };
}
export function orderedSpaces(machine, local, groupId) {
  const group = machine.groups.find(g => g.id === groupId);
  const assigned = new Set(machine.groups.flatMap(g => g.spaces));
  const eligible = group ? local.filter(s => group.spaces.includes(s.id)) : local.filter(s => !assigned.has(s.id));
  const order = group ? group.spaces : machine.ungrouped;
  const byId = new Map(eligible.map(s => [s.id, s]));
  return [...order.map(id => byId.get(id)).filter(Boolean), ...eligible.filter(s => !order.includes(s.id))];
}
export function moveWorkspace(state, allSpaces, sourceId, target, graph) {
  const source = allSpaces.find(s => s.id === sourceId);
  if (!source || graph.linked.has(sourceId) || graph.linked.has(target.spaceId)
      || machineKey(source.machine) !== machineKey(target.machine)) return false;
  const machine = bundleGroups(machineGroups(state, source.machine), graph);
  if (target.groupId && !machine.groups.some(g => g.id === target.groupId)) return false;
  const local = allSpaces.filter(s => machineKey(s.machine) === machineKey(source.machine));
  const roots = local.filter(s => !graph.parent.has(s.id));
  const order = orderedSpaces(machine, roots, target.groupId).map(s => s.id).filter(id => id !== sourceId);
  let index = target.spaceId ? order.indexOf(target.spaceId) : order.length;
  if (target.spaceId === sourceId || index < 0) return false;
  if (target.spaceId && target.after) index++;
  const moving = new Set([sourceId, ...(graph.children.get(sourceId) ?? []).map(s => s.id)]);
  const list = target.groupId ? machine.groups.find(g => g.id === target.groupId).spaces : machine.ungrouped;
  const absent = list.filter(id => !local.some(s => s.id === id) && !moving.has(id));
  order.splice(index, 0, sourceId);
  const expanded = order.flatMap(id => [id, ...(graph.children.get(id) ?? []).map(s => s.id)]);
  machine.groups.forEach(g => { g.spaces = g.spaces.filter(id => !moving.has(id)); });
  machine.ungrouped = machine.ungrouped.filter(id => !moving.has(id));
  if (target.groupId) machine.groups.find(g => g.id === target.groupId).spaces = [...expanded, ...absent];
  else machine.ungrouped = [...expanded, ...absent];
  state.machines[machineKey(source.machine)] = machine;
  return true;
}
export function moveGroup(data, sourceId, targetId, after) {
  const from = data.groups.findIndex(group => group.id === sourceId);
  if (from < 0 || sourceId === targetId || !data.groups.some(group => group.id === targetId)) return false;
  const [source] = data.groups.splice(from, 1);
  const to = data.groups.findIndex(group => group.id === targetId);
  data.groups.splice(to + (after ? 1 : 0), 0, source);
  return true;
}
export function moveSibling(orders, graph, sourceId, target) {
  const main = graph.parent.get(sourceId);
  if (!main || main !== target.parentId || graph.parent.get(target.spaceId) !== main || sourceId === target.spaceId) return false;
  const order = graph.children.get(main).map(space => space.id).filter(id => id !== sourceId);
  const index = order.indexOf(target.spaceId);
  if (index < 0) return false;
  order.splice(index + (target.after ? 1 : 0), 0, sourceId);
  const absent = uniqueIds(orders[main]).filter(id => !graph.children.get(main).some(space => space.id === id));
  orders[main] = [...order, ...absent];
  return true;
}
const contains = (bounds, position) => bounds && position.x >= bounds.x && position.x < bounds.x + bounds.width && position.y >= bounds.y && position.y < bounds.y + bounds.height;

export default class Sidebar extends View {
  init(_props, cx) {
    this.selectedTab = "spaces";
    this.drag = null;
    this.over = null;
    this.suppressClick = null;
    this.editing = null;
    this.input = InputState.new({ placeholder: "Group name" });
    this.input.on("submit", (_e, cx) => this.saveGroup(cx));
    this.handle = cx.focus_handle();
    this.identities = new Map();
    this.discovering = false;
    if (!checking()) cx.timer.every(60000, cx => {
      if (window()?.visible && this.selectedTab === "spaces") this.discover(cx);
    });
  }
  discover(cx) {
    if (checking() || this.discovering) return;
    const allPanes = panes();
    // Local only. No remote exec or guessed path-based repository matching.
    // Bound cache/work per pass; excess spaces retain the ordinary fallback.
    const keys = [...new Set(spaces().filter(space => space.machine == null).map(space => placeKey(space, allPanes)))].slice(0, 256);
    const live = new Set(keys);
    for (const key of this.identities.keys()) if (!live.has(key)) this.identities.delete(key);
    const pending = keys.filter(key => Date.now() - (this.identities.get(key)?.at ?? 0) >= 60000);
    if (!pending.length) return;
    this.discovering = true;
    cx.spawn(async cx => {
      try {
        let next = 0;
        await Promise.all(Array.from({ length: Math.min(3, pending.length) }, async () => {
          while (next < pending.length) {
            const key = pending[next++];
            const [on, cwd] = JSON.parse(key);
            let info = this.identities.get(key)?.info ?? null;
            if (on === null && cwd) {
              try {
                // Separate reads preserve folder names containing newlines. No shell.
                const results = await Promise.allSettled([
                  exec("git", ["rev-parse", "--path-format=absolute", "--show-toplevel"], { cwd, timeout: 5000 }),
                  exec("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd, timeout: 5000 }),
                  exec("git", ["rev-parse", "--path-format=absolute", "--git-dir"], { cwd, timeout: 5000 }),
                ]);
                if (results.every(result => result.status === "fulfilled" && result.value.code === 0)) {
                  const top = results[0].value.stdout.replace(/\n$/, "");
                  const common = results[1].value.stdout.replace(/\n$/, "");
                  const gitDir = results[2].value.stdout.replace(/\n$/, "");
                  info = top && common && gitDir ? { repo: JSON.stringify([on, common]), linked: gitDir !== common } : null;
                } else if (results.some(result => result.status === "fulfilled" && /not a git repository/i.test(result.value.stderr))) {
                  info = null;
                }
              } catch { /* Transient failure: retain last known identity, retry later. */ }
            }
            this.identities.set(key, { info, at: Date.now() });
          }
        }));
      } finally {
        this.discovering = false;
        cx.notify();
      }
    });
  }
  graph(allSpaces = spaces()) {
    return bundles(allSpaces, panes(), this.identities, readMap(TREES_KEY));
  }
  mutate(machine, change) {
    if (checking()) return;
    const state = readGroups();
    const data = machineGroups(state, machine);
    change(data);
    state.machines[machineKey(machine)] = data;
    setShared(GROUPS_KEY, state);
  }
  newWorkspace(machine, groupId, cx) {
    if (checking()) return;
    if (!groupId) { run("space.new", { machine: machine ?? "" }); return; }
    cx.spawn(async (cx) => {
      try {
        // Unlike run(), the documented CLI response identifies this exact creation.
        const result = await exec("herdr-app", ["do", "space.new", JSON.stringify({ machine: machine ?? "" })]);
        if (result.code !== 0) throw new Error(result.stderr || result.stdout || "Workspace creation failed");
        const created = JSON.parse(result.stdout);
        if (typeof created?.space !== "string" || !created.space) throw new Error("Workspace response has no ID; no group membership changed");
        this.mutate(machine, data => {
          const group = data.groups.find(g => g.id === groupId);
          if (!group) throw new Error("Workspace created, but its target group no longer exists; left ungrouped");
          group.spaces = uniqueIds([...group.spaces, created.space]);
          group.collapsed = false;
          data.collapsed = false;
        });
        cx.notify();
      } catch (error) {
        notify({ title: "New workspace", body: String(error), level: "error" });
      }
    });
  }
  editGroup(machine, group, cx) {
    this.editing = { machine, id: group?.id ?? null };
    this.input.set_value(group?.name ?? "");
    this.input.focus();
    cx.notify();
  }
  saveGroup(cx) {
    const editing = this.editing;
    const name = this.input.value().trim();
    if (!editing || !name) return;
    this.mutate(editing.machine, data => {
      if (editing.id) {
        const group = data.groups.find(g => g.id === editing.id);
        if (group) group.name = name;
      } else {
        let id;
        do { id = `group-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`; } while (data.groups.some(g => g.id === id));
        data.groups.push({ id, name, collapsed: false, spaces: [] });
        data.collapsed = false;
      }
    });
    this.editing = null;
    this.input.blur();
    cx.notify();
  }
  editor(machine) {
    return row().h(28).flex_shrink_0().ml(20).gap(3)
      .child(Input.new(this.input).h(28).flex_1().min_w(0).px(6).bg(C.dark).text_color(C.white).text_size(15))
      .child(button(`group-save-${machineKey(machine)}`, "Save", C.blue, cx => this.saveGroup(cx)).h(28))
      .child(button(`group-cancel-${machineKey(machine)}`, "×", C.red, cx => { this.editing = null; this.input.blur(); cx.notify(); }).h(28));
  }
  accepts(target) {
    if (!this.drag || machineKey(this.drag.machine) !== machineKey(target.machine)) return false;
    if (this.drag.kind === "group") return target.kind === "group" && target.groupId !== this.drag.id;
    if (this.drag.kind === "child") return Boolean(this.drag.parentId) && target.kind === "child" && target.parentId === this.drag.parentId && target.spaceId !== this.drag.id;
    return target.kind !== "child" && target.spaceId !== this.drag.id;
  }
  startDrag(id, machine, kind, e, cx, parentId = null) {
    cx.stop_propagation();
    this.suppressClick = null;
    this.drag = { id, machine, kind, parentId, start: e.position, active: false };
    this.over = null;
  }
  dropZone(el, target) {
    const same = other => other && other.machine === target.machine && other.kind === target.kind && other.groupId === target.groupId && other.spaceId === target.spaceId;
    const active = this.drag?.active && same(this.over);
    return el.relative().on_window_mouse_move((e, cx) => {
      if (!this.drag?.active) return;
      const valid = this.accepts(target) && contains(e.bounds, e.position);
      if (valid) {
        const insertion = Boolean(target.spaceId || this.drag.kind === "group");
        const next = { ...target, after: insertion && e.local_position.y >= e.bounds.height / 2, bounds: e.bounds };
        if (JSON.stringify(this.over) !== JSON.stringify(next)) { this.over = next; cx.notify(); }
      } else if (same(this.over)) {
        this.over = null; cx.notify();
      }
    }).when(Boolean(active), el => el.child(div().absolute().left(0).right(0).h(2).bg("#a9eeff")
      .when(!this.over?.after && Boolean(target.spaceId || this.drag?.kind === "group"), line => line.top(0))
      .when(this.over?.after || (!target.spaceId && this.drag?.kind !== "group"), line => line.bottom(0))));
  }
  dragMove(e, cx) {
    if (!this.drag) return;
    if (e.pressed_button !== "left") { this.drag = null; this.over = null; cx.notify(); return; }
    if (!this.drag.active && Math.hypot(e.position.x - this.drag.start.x, e.position.y - this.drag.start.y) >= 5) {
      this.drag.active = true; this.suppressClick = this.drag.id; cx.notify();
    }
  }
  dragEnd(e, cx) {
    if (!this.drag) return;
    if (!checking() && this.drag.active && this.over && this.accepts(this.over) && contains(this.over.bounds, e.position)) {
      const allSpaces = spaces(), graph = this.graph(allSpaces);
      if (this.drag.kind === "group") {
        const state = readGroups(), data = machineGroups(state, this.drag.machine);
        if (moveGroup(data, this.drag.id, this.over.groupId, this.over.after)) {
          state.machines[machineKey(this.drag.machine)] = data;
          setShared(GROUPS_KEY, state);
        }
      } else if (this.drag.kind === "child") {
        const orders = { ...readMap(TREES_KEY) };
        // Revalidate current ownership on release; stale pointer state cannot detach.
        if (graph.parent.get(this.drag.id) === this.drag.parentId && moveSibling(orders, graph, this.drag.id, this.over)) setShared(TREES_KEY, orders);
      } else {
        const state = readGroups();
        if (moveWorkspace(state, allSpaces, this.drag.id, this.over, graph)) setShared(GROUPS_KEY, state);
      }
    }
    this.drag = null; this.over = null; cx.notify();
  }
  workspace(space, machine, groupId, kids = [], parentId = null, frozen = false) {
    const color = elementColor("space", space.id);
    const ink = elementStyle("space", space.id).foreground;
    const expanded = readMap(FOLDS_KEY)[space.id] === true;
    const working = kids.filter(child => child.status === "working").length;
    const blocked = kids.filter(child => child.status === "blocked").length;
    const summary = `${kids.length} linked worktrees · ${working} running · ${blocked} blocked`;
    const signal = expanded ? space.status : ["blocked", "done", "working", "idle"].find(status => space.status === status || kids.some(child => child.status === status)) ?? "idle";
    const hint = parentId ? `${space.name} · ${space.status} · Fixed worktree bundle; drag only to reorder siblings`
      : frozen ? `${space.name} · ${space.status} · Worktree main space unavailable; group movement locked`
      : `${space.name} · ${space.status}${kids.length ? ` · ${summary}` : ""}`;
    const height = parentId ? 20 : 22;
    return this.dropZone(row().id(`space-${space.id}`).h(height).flex_shrink_0().ml(parentId ? 36 : 20).gap(3).cursor_pointer()
      .hover(el => el.opacity(0.82))
      .accessibility_label(`Select space ${hint}`).tooltip(hint)
      .on_mouse_down("left", (e, cx) => {
        if (frozen && !parentId) { cx.stop_propagation(); return; }
        this.startDrag(space.id, machine, parentId ? "child" : "space", e, cx, parentId);
      })
      .on_click((_e, cx) => { cx.stop_propagation(); if (this.suppressClick !== space.id) run("space.select", { id: space.id }); })
      .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); run("space.rename", { id: space.id }); })
      .child(pillCap(`space-cap-${space.id}`, signal, color, height, elementKey("space", space.id), `space ${space.name}`))
      .when(kids.length > 0, el => el.child(row().id(`worktree-toggle-${space.id}`).w(22).h(height).flex_shrink_0().justify_center().bg(color)
        .cursor_pointer().role("button").accessibility_label(`${expanded ? "Collapse" : "Expand"} ${summary}`).tooltip(summary)
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click((_e, cx) => {
          cx.stop_propagation();
          if (!checking()) setShared(FOLDS_KEY, { ...readMap(FOLDS_KEY), [space.id]: !expanded });
          cx.notify();
        }).child(icon(expanded ? "chevron-down" : "chevron-right", 16).text_color(ink))))
      .child(row().relative().h(height).flex_shrink_0().flex_1().min_w(0).gap(7).px(7).bg(color)
        .when(!kids.length, el => el.child(icon("folder", parentId ? 14 : 18).text_color(ink)))
        .child(text(space.name, parentId ? 11 : 13, ink).font_weight(500).flex_1())
        .when(kids.length > 0, el => el.child(text(expanded ? `${kids.length}` : `${kids.length} · ▶${working} !${blocked}`, 13, ink).flex_shrink_0().tooltip(summary)))
        .when(space.active, el => el.child(div().absolute().bottom(0).left(0).right(0).h(3).bg(C.white).overflow_hidden()
            .child(image("mods/blitz-lcars/marquee.svg").absolute().top(0).left(0).w(480).h(3)
              .loop("left", { from: -480, to: 0, period: 80000, easing: "linear" })))))
      .when(!(frozen && !parentId), el => el.child(button(`close-space-${space.id}`, "", C.red, () => run("space.close", { id: space.id }), `Close workspace ${space.name} and end its terminals`)
        .w(28).h(height).px(0).justify_center().rounded_r(4)
        .child(svg("mods/blitz-lcars-pane/close.svg").size(parentId ? 15 : 18).text_color(C.white).flex_shrink_0()))),
      { machine, groupId, spaceId: space.id, parentId, kind: parentId ? "child" : "space" });
  }
  workspaceRows(members, machine, groupId, graph) {
    return members.filter(space => !graph.parent.has(space.id)).flatMap(space => {
      const kids = graph.children.get(space.id) ?? [];
      const rows = [this.workspace(space, machine, groupId, kids, null, graph.linked.has(space.id))];
      if (readMap(FOLDS_KEY)[space.id] === true) rows.push(...kids.map(child => this.workspace(child, machine, groupId, [], space.id)));
      return rows;
    });
  }
  close() { this.input.release(); }
  render(cx) {
    const allSpaces = spaces();
    const allAgents = agents();
    const states = ["blocked", "done", "working", "idle"];
    const ordered = states.flatMap(status => allAgents.filter(a => a.status === status));
    if (!checking()) setAgentOrder(ordered.map(a => a.address));
    const showingSpaces = this.selectedTab === "spaces";
    const tabs = row().id("sidebar-tabs").role("tab_list").flex_1().gap(4)
      .accessibility_label("Sidebar lists")
      .children(["spaces", "agents"].map(name => {
        const selected = this.selectedTab === name;
        const color = name === "spaces" ? C.orange : C.purple;
        return div().id(`sidebar-tab-${name}`).role("tab").aria_selected(selected).h(40).flex_1().min_w(0)
          .flex().items_center().justify_center().rounded(5).cursor_pointer()
          .bg(selected ? color : C.dark).border_b(3).border_color(selected ? C.white : C.chrome)
          .text_color(C.white).accessibility_label(name === "spaces" ? "Spaces" : "Agents")
          .hover(el => el.opacity(0.82))
          .on_click((_e, cx) => { this.selectedTab = name; cx.notify(); })
          .child(text(name.toUpperCase(), 18, C.white));
      }));
    const action = showingSpaces
      ? button("add-space", "", C.chrome, () => run("space.new"), "New space").child(icon("plus", 20))
      : button("agent-next", "", C.chrome, () => run("agent.next"), "Next agent").child(icon("clock"));
    const header = row().h(48).flex_shrink_0().gap(4).pl(0).pr(16)
      .child(action.h(40).w(32).px(0).justify_center()).child(tabs);
    let section;
    if (showingSpaces) {
      this.discover(cx);
      const graph = this.graph(allSpaces);
      const spaceList = col().flex_1().min_h(0).gap(4).overflow_y_scrollbar();
      machines().forEach((machine, index) => {
        const key = machine.name ?? "";
        const data = bundleGroups(machineGroups(readGroups(), machine.name), graph);
        const folded = data.collapsed;
        const color = elementColor("machine", machine.name);
        const machineInk = elementStyle("machine", machine.name).foreground;
        const localSpaces = allSpaces.filter(s => s.machine === machine.name);
        const status = states.find(status => localSpaces.some(space => space.status === status)) ?? "idle";
        const group = col().gap(3).mb(3).flex_shrink_0();
        const toggle = (_e, cx) => {
          cx.stop_propagation();
          this.mutate(machine.name, data => { data.collapsed = !data.collapsed; });
          cx.notify();
        };
        const toggleLabel = `${folded ? "Expand" : "Collapse"} ${machine.name ?? "This computer"}`;
        group.child(row().h(24).flex_shrink_0().gap(3).bg(C.chrome).text_color(C.white).hover(el => el.opacity(0.82))
          .child(pillCap(`machine-cap-${key}`, status, color, 24, elementKey("machine", machine.name), `machine ${machine.name ?? "This computer"}`))
          .child(row().id(`machine-${key}`).h(24).flex_shrink_0().flex_1().min_w(0).gap(7).px(7).bg(color)
            .accessibility_label(machine.name ?? "This computer")
            .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
            .on_click((_e, cx) => cx.stop_propagation())
            .child(icon(machine.name ? "server" : "monitor").text_color(machineInk))
            .child(text((machine.name ?? "This computer").toUpperCase(), 18, machineInk).font_weight(600).flex_1()))
          .child(button(`group-create-${key}`, "", color, cx => this.editGroup(machine.name, null, cx), "Create group").h(24).w(32).px(0).justify_center()
            .child(svg("mods/blitz-lcars-sidebar/group.svg").size(20).text_color(machineInk).flex_shrink_0()))
          .child(row().id(`machine-toggle-${key}`).w(28).h(24).flex_shrink_0().justify_center()
            .bg(color).rounded_r(4).cursor_pointer().role("button")
            .accessibility_label(toggleLabel).tooltip(toggleLabel)
            .on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_click(toggle)
            .child(icon(folded ? "chevron-right" : "chevron-down", 18).text_color(machineInk))));
        if (!folded) {
          for (const entry of data.groups) {
            const members = orderedSpaces(data, localSpaces, entry.id);
            const working = allAgents.some(a => a.status === "working" && members.some(s => s.id === a.space));
            const groupColor = elementColor("group", entry.id);
            const groupInk = elementStyle("group", entry.id).foreground;
            const signal = pillCap(`group-cap-${entry.id}`, working ? "working" : "idle", groupColor, 24,
              elementKey("group", entry.id), `group ${entry.name}`);
            group.child(this.dropZone(row().id(`group-${entry.id}`).h(24).flex_shrink_0().ml(10).gap(3).hover(el => el.opacity(0.82))
              .child(signal)
              .child(row().id(`group-toggle-${entry.id}`).h(24).flex_1().min_w(0).px(8).bg(groupColor).cursor_pointer()
                .accessibility_label(`${entry.collapsed ? "Expand" : "Collapse"} group ${entry.name}; drag to reorder groups`)
                .tooltip("Click to fold; drag above/below another group to reorder")
                .on_mouse_down("left", (e, cx) => this.startDrag(entry.id, machine.name, "group", e, cx))
                .on_click((_e, cx) => {
                  cx.stop_propagation();
                  if (this.suppressClick !== entry.id) this.mutate(machine.name, data => { const g = data.groups.find(g => g.id === entry.id); if (g) g.collapsed = !g.collapsed; });
                  cx.notify();
                }).child(text(`${entry.collapsed ? "▸" : "▾"} ${entry.name.toUpperCase()}`, 15, groupInk).font_weight(600)))
              .child(button(`group-rename-${entry.id}`, "", groupColor, cx => this.editGroup(machine.name, entry, cx), `Rename group ${entry.name}`).h(24).w(28).px(0).justify_center().child(text("…", 16, groupInk)))
              .child(button(`group-new-workspace-${entry.id}`, "", groupColor, cx => this.newWorkspace(machine.name, entry.id, cx), `New workspace in ${entry.name}`)
                .h(24).w(32).px(0).justify_center().child(icon("plus", 18).text_color(groupInk))),
              { machine: machine.name, groupId: entry.id, spaceId: null, kind: "group" }));
            if (this.editing?.id === entry.id && machineKey(this.editing.machine) === machineKey(machine.name)) group.child(this.editor(machine.name));
            if (!entry.collapsed) group.children(this.workspaceRows(members, machine.name, entry.id, graph));
          }
          group.child(this.dropZone(row().id(`ungrouped-${key}`).h(24).flex_shrink_0().ml(10).gap(3).hover(el => el.opacity(0.82))
            .accessibility_label("Drop workspace here to ungroup")
            .child(div().w(18).h(24).flex_shrink_0().rounded_l(12).bg(C.dark))
            .child(row().h(24).px(8).flex_1().min_w(0).bg(C.dark)
              .child(text("UNGROUPED", 15).font_weight(600)))
            .child(button(`ungrouped-new-workspace-${key}`, "", C.dark, cx => this.newWorkspace(machine.name, null, cx), "New workspace in Ungrouped")
              .h(24).w(32).px(0).justify_center().rounded_r(4).child(icon("plus", 18))),
            { machine: machine.name, groupId: null, spaceId: null, kind: "ungrouped" }));
          group.children(this.workspaceRows(orderedSpaces(data, localSpaces, null), machine.name, null, graph));
        }
        if (this.editing && !this.editing.id && machineKey(this.editing.machine) === machineKey(machine.name)) group.child(this.editor(machine.name));
        // Empty separator heading: local machine above, remote machines below.
        if (machine.name && index > 0 && machines()[index - 1].name === null) {
          spaceList.child(div().id("remote-divider").h(18).flex_shrink_0());
        }
        spaceList.child(group);
      });
      section = col().flex_1().min_h(0).pl(4).pr(16).child(spaceList);
    } else {
      const allPanes = panes();
      const agentList = col().flex_1().min_h(0).overflow_y_scrollbar().gap(10);
      for (const status of states) {
        const group = ordered.filter(a => a.status === status);
        if (!group.length) continue;
        agentList.child(col().gap(4).flex_shrink_0()
          .child(text(`${status.toUpperCase()} · ${group.length}`, 15, C.white).pl(8))
          .children(group.map(agent => {
            const pane = allPanes.find(p => p.terminal === agent.address);
            const tab = allSpaces.find(s => s.id === agent.space)?.tabs.find(t => t.id === agent.tab);
            const cwd = pane?.cwd;
            const label = agentLabel(agent, tab, cwd);
            const path = cwd || "Path unavailable";
            const details = `${agent.status} · ${agent.program.name} · ${label || "No task title reported"} · ${agent.space_name} · ${path}`;
            const spaceColor = elementColor("space", agent.space);
            const color = elementColor("agent", agent.address, spaceColor);
            const ownStyle = elementStyle("agent", agent.address, spaceColor);
            const ink = ownStyle.custom ? ownStyle.foreground : elementStyle("space", agent.space).foreground;
            const isPi = agent.program.key === "pi" || agent.app === "pi";
            const headingText = isPi ? label : [agent.program.name, label].filter(Boolean).join(" · ");
            const heading = row().gap(6).child(programIcon(agent.program, ink));
            if (headingText) heading.child(text(headingText, 16, ink).flex_1());
            return row().id(`agent-${agent.address}`).h(48).gap(3).cursor_pointer()
              .accessibility_label(details).tooltip(details)
              .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
              .on_click((_e, cx) => { cx.stop_propagation(); run("agent.focus", { terminal: agent.address }); })
              .child(pillCap(`agent-cap-${agent.address}`, agent.status, color, 48, elementKey("agent", agent.address), `agent ${headingText || agent.program.name}`))
              .child(col().relative().h_full().flex_1().min_w(0).justify_center().gap(2).px(7).pb(3).rounded_r(4).bg(color)
                .child(heading)
                .child(text(path, 15, ink).text_ellipsis_start().tooltip(path))
                .when(agent.focused, el => el.child(div().absolute().bottom(0).left(0).right(0).h(3).bg(C.white).overflow_hidden()
                  .child(image("mods/blitz-lcars/marquee.svg").absolute().top(0).left(0).w(480).h(3)
                    .loop("left", { from: -480, to: 0, period: 80000, easing: "linear" })))));
          })));
      }
      if (!ordered.length) agentList.child(text("No agents", 15, C.white).px(8));
      section = col().flex_1().min_h(0).pl(0).pr(16).child(agentList);
    }
    const railPart = (color, label) => col().flex_1().min_h(0).bg(color).justify_end().items_end().pr(6).pb(8).child(text(label, 16));
    const rail = col().w(36).h_full().gap(4).flex_shrink_0()
      .child(railPart(showingSpaces ? C.orange : C.purple,
        String(showingSpaces ? allSpaces.length : allAgents.length).padStart(2, "0")))
      .child(div().id("settings-rail").role("button").h(80)
        .bg(shared("blitz-lcars.settings-hover") ? "#045c6f" : C.blue).flex_shrink_0().cursor_pointer()
        .on_hover(hovered => {
          const key = "blitz-lcars.settings-hover";
          if (hovered) setShared(key, "settings-rail");
          else if (shared(key) === "settings-rail") setShared(key, null);
        })
        .accessibility_label("Settings").tooltip("Settings")
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click((_e, cx) => { cx.stop_propagation(); run("app.settings"); }));
    return row().id("sidebar-root").track_focus(this.handle).size_full().gap(8).bg(C.chrome)
      .on_window_mouse_move((e, cx) => this.dragMove(e, cx))
      .on_window_mouse_up("left", (e, cx) => this.dragEnd(e, cx))
      .on_key_down((e, cx) => { if (e.key === "escape") { this.editing = null; this.input.blur(); this.drag = null; this.over = null; cx.stop_propagation(); cx.notify(); } })
      .child(rail)
      // Flexible width: size_full() would add the 36px rail on top of 100% and clip every row's right edge.
      .child(col().flex_1().min_w(0).h_full().gap(4).bg(C.chrome).font_family("Geist").font_weight(700).text_color(C.white)
        .child(header).child(section));
  }
}
