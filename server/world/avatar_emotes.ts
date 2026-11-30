import type { ServerContext } from "../database/context";
import type { PlayerSession } from "../database/peer";
import { notifyRenderWorldDirty } from "./render_events";

/** Non-looping client animations finish in 1..3s (`Func 1945`). */
const LOOPING_POSES = new Set<number>([
  8,  // /dance
  9,  // /sleep
  12, // /cheer
  13, // /shower
  22, // /furious
  23, // /popcorn
  24, // /fold
  25, // /dab
  26, // /bestmates
  28, // /dance2 / /floss
  29, // /march
  33, // /creativedance
]);

const NON_LOOPING_POSE_MS = 3000;

export type ParsedEmoteAction =
  | { kind: "pose"; pose: number; expression?: number }
  | { kind: "expr"; chatExpression: number };

/** Maps `OnAction` strings (`Func 4600` & `Func 1947`) to WASM avatar pose or chat expression. */
export function parseEmoteAction(action: string): ParsedEmoteAction | null {
  switch (action) {
    case "/wave":
      return { kind: "pose", pose: 7 };
    case "/dance":
      return { kind: "pose", pose: 8 };
    case "/sleep":
      return { kind: "pose", pose: 9 };
    case "/yes":
      return { kind: "pose", pose: 10 };
    case "/no":
      return { kind: "pose", pose: 11 };
    case "/cheer":
      return { kind: "pose", pose: 12 };
    case "/shower":
      return { kind: "pose", pose: 13 };
    case "/fp":
      return { kind: "pose", pose: 15 };
    case "/omg":
      return { kind: "pose", pose: 16 };
    case "/idk":
      return { kind: "pose", pose: 18 };
    case "/rolleyes":
      return { kind: "pose", pose: 21 };
    case "/furious":
      return { kind: "pose", pose: 22 };
    case "/popcorn":
      return { kind: "pose", pose: 23 };
    case "/fold":
    case "/foldarms":
      return { kind: "pose", pose: 24 };
    case "/dab":
      return { kind: "pose", pose: 25 };
    case "/bestmates":
      return { kind: "pose", pose: 26 };
    case "/backflip":
      return { kind: "pose", pose: 27 };
    case "/dance2":
    case "/floss":
      return { kind: "pose", pose: 28 };
    case "/march":
      return { kind: "pose", pose: 29 };
    case "/sassy":
      return { kind: "pose", pose: 30 };
    case "/squish":
      return { kind: "pose", pose: 31 };
    case "/smh":
      return { kind: "pose", pose: 32 };
    case "/creativedance":
      return { kind: "pose", pose: 33 };
    case "/fuckyou":
      return { kind: "pose", pose: 34, expression: 12 };
    case "/confused":
      return { kind: "pose", pose: 35 };
    case "/beg":
      return { kind: "pose", pose: 36 };
    case "/smile":
      return { kind: "expr", chatExpression: 1 };
    case ":P":
      return { kind: "expr", chatExpression: 3 };
    case "/mad":
      return { kind: "expr", chatExpression: 5 };
    case "/laugh":
    case "/lol":
      return { kind: "expr", chatExpression: 8 };
    case "/cry":
      return { kind: "expr", chatExpression: 9 };
    case "/wink":
      return { kind: "expr", chatExpression: 13 };
    case "/love":
      return { kind: "expr", chatExpression: 14 };
    case "/troll":
      return { kind: "expr", chatExpression: 15 };
    case "/shy":
      return { kind: "expr", chatExpression: 27 };
    case "/grumpy":
      return { kind: "expr", chatExpression: 28 };
    default:
      return null;
  }
}

/** Matches `Func 2588` chat smiley precedence (`null` when text contains no smiley, `0` on `:|`). */
export function parseChatSmiley(text: string): number | null {
  if (!text) return null;
  if (text.includes(":)")) return 1;
  if (text.includes(">:(")) return 5;
  if (text.includes(":D") || text.includes("lol") || text.includes("LOL")) return 8;
  if (text.includes(":(")) return 2;
  if (text.includes(":P") || text.includes(":p")) return 3;
  if (text.includes(":O") || text.includes(":o")) return 4;
  if (text.includes(":~(") || text.includes(":'(") || text.includes(":,(")) return 9;
  if (text.includes(":|")) return 0;
  if (text.includes(":/") || text.includes(":,")) return 10;
  if (text.includes(":I") || text.includes(":i")) return 200;
  if (text.includes(";)")) return 13;
  return null;
}

export function recordPlayerEmoteAction(
  ctx: ServerContext,
  session: PlayerSession,
  action: string,
  saveNow = true
): void {
  const parsed = parseEmoteAction(action);
  if (!parsed) return;
  if (parsed.kind === "pose") {
    session.account.lastEmotePose = parsed.pose;
    session.account.lastEmoteChatExpr = undefined;
    session.activeEmotePoseUntil = LOOPING_POSES.has(parsed.pose)
      ? Number.POSITIVE_INFINITY
      : Date.now() + NON_LOOPING_POSE_MS;
  } else {
    session.account.lastEmotePose = undefined;
    session.account.lastEmoteChatExpr = parsed.chatExpression;
    session.activeEmotePoseUntil = 0;
  }
  ctx.dirty = true;
  if (saveNow) ctx.savePlayersNow();
  notifyRenderWorldDirty(session.world?.name ?? null, session.account.userId);
}

export function recordPlayerChatSmiley(
  ctx: ServerContext,
  session: PlayerSession,
  text: string,
  saveNow = true
): void {
  const expr = parseChatSmiley(text);
  if (expr === null) return;
  if (expr === 0) {
    session.account.lastEmotePose = undefined;
    session.account.lastEmoteChatExpr = undefined;
    session.activeEmotePoseUntil = 0;
  } else {
    const stillInPose =
      typeof session.activeEmotePoseUntil === "number" && Date.now() < session.activeEmotePoseUntil;
    if (!stillInPose) {
      session.account.lastEmotePose = undefined;
      session.activeEmotePoseUntil = 0;
    }
    session.account.lastEmoteChatExpr = expr;
  }
  ctx.dirty = true;
  if (saveNow) ctx.savePlayersNow();
  notifyRenderWorldDirty(session.world?.name ?? null, session.account.userId);
}
