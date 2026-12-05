import type { ServerContext } from "../database/context";
import type { PlayerSession } from "../database/peer";

export function handleCallFunction(
  _ctx: ServerContext,
  _session: PlayerSession,
  _extendedData: Buffer | undefined
): void {
  // Client-initiated PACKET_CALL_FUNCTION variants are unused now that dialog theme
  // customization runs natively inside the WASM dialog engine via `add_color_slider|`.
  //
  // Diagnostic: the WASM client echoes a variant back to the server the moment a
  // NetAvatar enters the DIE animation (#1945 offsets 30442..30580 -> call_indirect
  // 2856 with the 8-byte string "OnKilled"), so the names logged here tell us
  // whether the death state was ever reached on the client at all. Variant names are
  // the only printable runs in the payload, so a plain ASCII scan is enough.
  if (!_extendedData || _extendedData.length < 4) return;
  const names: string[] = [];
  let run = "";
  for (const byte of _extendedData) {
    if (byte >= 0x20 && byte < 0x7f) {
      run += String.fromCharCode(byte);
    } else {
      if (run.length >= 3) names.push(run);
      run = "";
    }
  }
  if (run.length >= 3) names.push(run);
  if (names.length > 0) {
    console.log(`[variant] ${_session.account.name} -> ${names.join(" | ")}`);
  }
}
