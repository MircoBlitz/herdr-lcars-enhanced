// View-owned totals: count observed phases only, never reconstruct earlier history.
export function paneTelemetry(pane, agents, now, totals) {
  const agent = pane?.terminal ? agents.find(agent => agent.address === pane.terminal) : null;
  const phase = agent?.status === "working" ? "working" : agent?.status === "blocked" ? "waiting" : null;
  totals.working ??= 0;
  totals.waiting ??= 0;
  if (Number.isFinite(totals.at)) {
    now = Math.max(totals.at, now);
    const sameTerminal = totals.address === pane?.terminal;
    const changed = !sameTerminal || totals.phase !== phase;
    const transition = changed && sameTerminal && Number.isFinite(agent?.since) && agent.since >= totals.at && agent.since <= now
      ? agent.since : now;
    if (totals.phase) totals[totals.phase] += transition - totals.at;
    if (changed && phase) totals[phase] += now - transition;
  }
  totals.at = now;
  totals.phase = phase;
  totals.address = pane?.terminal;
  const isAgent = !!agent || pane?.program?.agent === true;
  return { branch: pane?.branch || null, isAgent, running: !!phase,
    working: formatDuration(totals.working), waiting: formatDuration(totals.waiting) };
}

export function formatDuration(milliseconds) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")} m`;
}

export function directoryLabel(path) {
  const characters = Array.from(path ?? "—");
  return characters.length > 48 ? `…${characters.slice(-47).join("")}` : characters.join("");
}
