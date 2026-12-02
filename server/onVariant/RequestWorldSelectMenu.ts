import { SERVER_NAME } from "../config/branding";
import { isPlayableWorldName } from "../database/world-policy";
import { makeVariantPacket } from "../proton/packet";
import type { PlayerSession } from "../database/peer";
import type { WorldInstance } from "../database/world";

export const GAZETTE_NEWS: Array<{ title: string; body: string }> = [
  {
    title: `Welcome to ${SERVER_NAME}`,
    body: "Original-reference items, secure GrowID registration, saved outfits and native Shop.",
  },
  {
    title: "Useful Commands",
    body: "Use `5/find <name>`` to browse items, `5/rank`` to see your role, `5/mods`` for online staff, and `5/help`` for commands.",
  },
  {
    title: "PC Controls & Fullscreen",
    body: "Open `wOptions`` anytime to toggle `wFullscreen`` or customize PC controls in `wEdit Hotkeys``!",
  },
];

/** The one world this server advertises. Everything else is reachable with /go. */
export const MAIN_WORLD = "START";

/** Only show a peer count when it is a real number of players. */
const peersOf = (w: WorldInstance | undefined): number => (w ? w.peers.size : 0);

export function RequestWorldSelectMenu(
  session: PlayerSession,
  worlds: Map<string, WorldInstance>
): void {
  const lines: string[] = [];
  // Occupied worlds are green, empty ones the neutral grey. Never red: a red tile
  // reads as "locked" to players. Scale stays 1 for everything so the grid lines up.
  const row = (name: string, peers: number): string =>
    `add_floater|${name}|${peers > 0 ? peers : ""}|1|${peers > 0 ? 56743 : 3417414143}`;

  // The client list is a flat grid (headings and set_max_rows are ignored by the
  // web renderer), so the menu lists every world that currently has players,
  // busiest first, plus the main world so there is always something to click.
  lines.push(`default|${MAIN_WORLD}`);
  lines.push("add_filter|");
  lines.push("");

  const shown = new Set<string>();
  const occupied = Array.from(worlds.values())
    .filter((w) => w.peers.size > 0)
    .sort((x, y) => y.peers.size - x.peers.size || x.name.localeCompare(y.name));
  for (const w of occupied) {
    shown.add(w.name);
    lines.push(row(w.name, w.peers.size));
  }
  if (!shown.has(MAIN_WORLD)) lines.push(row(MAIN_WORLD, peersOf(worlds.get(MAIN_WORLD))));
  lines.push("");

  // Recently visited, but only worlds that still exist, are playable and are not
  // already listed above: a stale name used to come back as a dead tile.
  const recent = (session.account.recentWorlds || [])
    .filter((n) => isPlayableWorldName(n))
    .filter((n) => worlds.has(n) && !shown.has(n))
    .slice(0, 8);
  for (const name of recent) {
    shown.add(name);
    lines.push(row(name, peersOf(worlds.get(name))));
  }
  if (recent.length > 0) lines.push("");

  session.peer.sendPacket(
    0,
    makeVariantPacket(["OnRequestWorldSelectMenu", lines.join("\n") + "\n"]),
    true
  );
}
