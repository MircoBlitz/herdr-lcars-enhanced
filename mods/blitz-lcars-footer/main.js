import { View, div } from "gpui-kit";
import { spaces, agents, machines, hc, run, props, checking, shared, setShared, window as appWindow, openOverlay } from "herdr";
import { C, row, text, button, signalBackground, elementColor, elementStyle } from "./ui.js";
import { updateAgentTime } from "./agent-time.js";

export function summarizeRemotes(configured, snapshot) {
  const names = new Set(configured.filter(machine => typeof machine.name === "string").map(machine => machine.name));
  if (snapshot === undefined) {
    return names.size ? { label: "REMOTES: CHECKING", color: C.chrome, hint: "Checking connection status for all configured remotes." } : null;
  }
  let entries;
  try {
    if (snapshot.code !== 0) throw new Error(snapshot.stderr || `machine ls failed (exit ${snapshot.code})`);
    const data = JSON.parse(snapshot.stdout);
    if (!Array.isArray(data?.machines)) throw new Error("Invalid machine snapshot: missing machines array");
    const seen = new Set();
    entries = data.machines.filter(machine => {
      if (!machine || typeof machine.name !== "string" || !machine.name || typeof machine.state !== "string") {
        throw new Error("Invalid machine snapshot: missing name or state");
      }
      if (seen.has(machine.name)) throw new Error(`Invalid machine snapshot: duplicate ${machine.name}`);
      seen.add(machine.name);
      return machine.temporary !== true;
    });
  } catch (error) {
    return { label: `REMOTES: ${names.size ? `${names.size} ERR` : "ERR"}`, color: C.red,
      hint: `Remote connection snapshot unavailable: ${String(error.message || error)}. Connection status unknown; not reconnecting.` };
  }
  for (const machine of entries) names.add(machine.name);
  if (!names.size) return null;
  const byName = new Map(entries.map(machine => [machine.name, machine]));
  const counts = { RECON: 0, LOGIN: 0, ERR: 0, CON: 0 };
  const details = [];
  for (const name of names) {
    const machine = byName.get(name);
    const state = machine?.state;
    const kind = state === "connected" ? "CON" : state === "connecting" ? "RECON" : state === "needs_login" ? "LOGIN" : "ERR";
    counts[kind]++;
    details.push(`${name}: ${state || "missing from snapshot"}${machine?.why ? ` — ${machine.why}` : ""}`);
  }
  const ok = counts.CON === names.size;
  return { label: ok ? "REMOTES: OK" : `REMOTES: ${Object.entries(counts).filter(([, count]) => count > 0).map(([kind, count]) => `${count} ${kind}`).join(" / ")}`,
    color: ok ? C.green : C.red, hint: `All configured remotes (${names.size}). ${details.join("; ")}` };
}

export default class Footer extends View {
  init(_props, cx) {
    if (checking() || _props?.part === "settings-join") return;
    this.observeAgentTime();
    this.refreshRemotes(cx);
    cx.timer.every(1000, cx => {
      this.observeAgentTime();
      if (!appWindow()?.visible) {
        this.remoteRefreshedAt = 0;
        return;
      }
      this.refreshRemotes(cx);
      cx.notify();
    });
  }
  observeAgentTime(allAgents = agents()) {
    if (checking() || props()?.part === "settings-join") return null;
    this.agentLedger ??= new Map();
    return updateAgentTime(this.agentLedger, allAgents, Date.now());
  }
  refreshRemotes(cx) {
    if (checking() || props()?.part === "settings-join" || !appWindow()?.visible || this.remoteInFlight) return;
    if (this.remoteRefreshedAt && Date.now() - this.remoteRefreshedAt < 5000) return;
    this.remoteInFlight = true;
    this.remoteRefreshedAt = Date.now();
    cx.spawn(async cx => {
      try {
        this.remoteSnapshot = await hc(["machine", "ls", "--json"]);
      } catch (error) {
        this.remoteSnapshot = { code: -1, stderr: String(error.message || error) };
      } finally {
        this.remoteInFlight = false;
      }
      cx.notify();
    });
  }
  render() {
    const settings = id => row().id(id).role("button").h_full()
      .bg(shared("blitz-lcars.settings-hover") ? "#045c6f" : C.blue).cursor_pointer()
      .accessibility_label("Settings").tooltip("Settings")
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_hover(hovered => {
        const key = "blitz-lcars.settings-hover";
        if (hovered) setShared(key, id);
        else if (shared(key) === id) setShared(key, null);
      })
      .on_click((_e, cx) => { cx.stop_propagation(); run("app.settings"); });
    if (props()?.part === "settings-join") return settings("settings-join").w_full();
    const space = spaces().find(s => s.active);
    const count = spaces().filter(s => s.machine === (space?.machine ?? null)).length;
    const machineColor = elementColor("machine", space?.machine ?? null);
    const allAgents = agents();
    const agentTime = this.observeAgentTime(allAgents);
    const agentTimeHint = "Approximate cumulative WORKING time observed across all agents and machines. Parallel working agents add separately; waiting, idle and done do not count. Contributions remain after agents disappear. Earlier phases are not reconstructed; app/mod reload resets the total.";
    const working = allAgents.filter(a => a.status === "working").length;
    const idle = allAgents.filter(a => a.status === "idle").length;
    const blocked = allAgents.filter(a => a.status === "blocked").length;
    const clock = new Date();
    const date = `${String(clock.getDate()).padStart(2, "0")}.${String(clock.getMonth() + 1).padStart(2, "0")}.${clock.getFullYear()}`;
    const time = `${date} · ${String(clock.getHours()).padStart(2, "0")}:${String(clock.getMinutes()).padStart(2, "0")}:${String(clock.getSeconds()).padStart(2, "0")}`;
    const cell = (value, color, ink = C.white) => row().h_full().px(10).bg(color).flex_shrink_0().child(text(value, 14, ink));
    const summaryHint = `${allAgents.length} agents total; ${working} working; ${idle} idle (native idle status only); ${blocked} blocked and needing user attention. Done agents remain in the total, not in idle or blocked.`;
    const summary = row().id("agent-summary").relative().h_full().px(10).flex_shrink_0()
      .bg(working > 0 ? C.chrome : C.purple).accessibility_label(summaryHint).tooltip(summaryHint);
    if (working > 0) summary.child(signalBackground("agent-summary-signal", C.green));
    summary.child(text(`${allAgents.length} AGENTS · ${working} WORKING · ${idle} IDLE`, 14).relative());
    const attentionHint = `${blocked} blocked agents need user attention; counts agents, not messages or done notifications.`;
    const remotes = summarizeRemotes(machines(), this.remoteSnapshot);
    return row().size_full().gap(4).bg(C.chrome)
      .child(row().w(300).h_full().gap(4).flex_shrink_0()
        .child(settings("settings-footer").w(92).justify_end().pr(12).rounded_bl(20).flex_shrink_0().child(text("SETTINGS", 14)))
        .child(button("add-machine", "ADD MACHINE", C.peach, () => run("app.settings", { section: "machines" }), "Machine settings").w(96).h_full().px(8).justify_center())
        .child(button("colour-palette", "COLOUR PALETTE", "#303340", () => {
          if (!checking()) openOverlay({ mod: "blitz-lcars-color-picker", kind: "dialog", width: 0.52, height: 0.62, props: { mode: "editor" } });
        }, "Edit machine, group and workspace palettes").w(104).h_full().px(8).justify_center()))
      .child(cell((space?.machine ?? "THIS COMPUTER").toUpperCase(), machineColor,
        elementStyle("machine", space?.machine ?? null, machineColor).foreground))
      .child(cell(`${count} SPACE${count === 1 ? "" : "S"}`, C.peach))
      .child(summary)
      .children(blocked > 0 ? [row().id("agent-attention").relative().h_full().px(10).flex_shrink_0().bg(C.chrome)
        .accessibility_label(attentionHint).tooltip(attentionHint)
        .child(signalBackground("agent-attention-signal", C.yellow))
        .child(text(`${blocked} BLOCKED`, 14).relative())] : [])
      .children(remotes ? [cell(remotes.label, remotes.color).id("remote-summary")
        .accessibility_label(remotes.hint).tooltip(remotes.hint)] : [])
      .children(agentTime !== null ? [cell(`WORK TIME ${agentTime}`, C.purple).id("agent-time")
        .accessibility_label(agentTimeHint).tooltip(agentTimeHint)] : [])
      .child(div().h_full().flex_1().min_w(0).bg(C.violet))
      .child(cell(time, C.blue))
      .child(button("commands", appWindow()?.platform === "macos" ? "⌘⇧P COMMANDS" : "CTRL+SHIFT+P COMMANDS", C.orange, () => run("app.palette"), "Command palette").h_full())
      .child(div().h_full().w(24).bg(C.orange).rounded_r(14).flex_shrink_0());
  }
}
