// Memory-only observed working time. No terminal-age or earlier-phase backfill.
export function updateAgentTime(ledger, agents, now) {
  const present = new Map(agents.map(agent => [agent.address, agent]));
  for (const [address, agent] of present) {
    if (!ledger.has(address)) {
      ledger.set(address, { milliseconds: 0, at: now, working: agent.status === "working" });
    }
  }
  let total = 0;
  for (const [address, entry] of ledger) {
    const agent = present.get(address);
    const working = agent?.status === "working";
    const end = Math.max(entry.at, now);
    const changed = entry.working !== working;
    const transition = changed && Number.isFinite(agent?.since) && agent.since >= entry.at && agent.since <= end
      ? agent.since : end;
    if (entry.working) entry.milliseconds += transition - entry.at;
    if (changed && working) entry.milliseconds += end - transition;
    entry.at = end;
    entry.working = working;
    total += entry.milliseconds;
  }
  return ledger.size ? formatAgentTime(total) : null;
}

function formatAgentTime(milliseconds) {
  const seconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(seconds / 60);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")} h`;
}
