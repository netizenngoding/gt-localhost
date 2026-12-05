/**
 * Built-in screen recorder.
 *
 * The self-wrench "Record" banner opens a classic OnDialogRequest. Recording has
 * no time limit: it runs in the web client (public/WebLoaderData/MagnoliaRecorder.js)
 * until the player taps the native camera button in the HUD or presses Stop here.
 * The server sends `OnMagnoliaRecord` start/stop through the uncompressed custom
 * variant channel that GameSDK.onPacket listens on; the client reports back every
 * stop as a `magnolia_record` dialog_return (`record_saved` / `record_failed`), so
 * both sides agree on whether a recording is running.
 */
import type { ServerContext } from "../database/context";
import type { PlayerSession } from "../database/peer";
import { OnConsoleMessage, OnDialogRequest } from "../onVariant";

const RECORD_ICON = 1608; // Movie Camera
export const RECORD_DIALOG = "magnolia_record";

interface RecordState {
  startedAt: number;
  audio: boolean;
}

const active = new WeakMap<PlayerSession, RecordState>();
const lastAudio = new WeakMap<PlayerSession, boolean>();

function clock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function openRecordDialog(ctx: ServerContext, session: PlayerSession): void {
  const st = active.get(session);
  const lines: string[] = [
    "set_default_color|`o",
    `add_label_with_icon|big|\`wRecord\`\`|left|${RECORD_ICON}|`,
    "add_spacer|small|",
  ];
  if (st) {
    const elapsed = (Date.now() - st.startedAt) / 1000;
    lines.push(
      `add_textbox|\`4Recording...\`\` \`w${clock(elapsed)}\`\`|left|`,
      `add_smalltext|Game sound: ${st.audio ? "`2On``" : "`4Off``"}|left|`,
      "add_smalltext|Tap the camera button on the right of your screen to stop at any time.|left|",
      "add_spacer|small|",
      "add_button|record_stop|`4Stop & Save``|noflags|0|0|",
      "add_quick_exit|",
      `end_dialog|${RECORD_DIALOG}|Close||`
    );
  } else {
    lines.push(
      "add_textbox|Record your game screen with no time limit. The video is saved to your device when you stop.|left|",
      "add_smalltext|While recording, a camera button shows the minutes recorded. Tap it to stop and save.|left|",
      "add_spacer|small|",
      `add_checkbox|record_audio|Record game sound|${lastAudio.get(session) === false ? 0 : 1}|`,
      "add_spacer|small|",
      "add_button|record_start|`2Start Recording``|noflags|0|0|",
      "add_quick_exit|",
      `end_dialog|${RECORD_DIALOG}|Cancel||`
    );
  }
  OnDialogRequest(session, lines.join("\n"));
}

function startRecording(ctx: ServerContext, session: PlayerSession, kv: Record<string, string>): void {
  if (active.has(session)) { openRecordDialog(ctx, session); return; }
  const audio = (kv.record_audio ?? "1").trim() !== "0";
  lastAudio.set(session, audio);
  active.set(session, { startedAt: Date.now(), audio });
  ctx.sendCustomVariant(session, "OnMagnoliaRecord", "start", audio ? "1" : "0");
  OnConsoleMessage(session, "Starting recording...");
  OnConsoleMessage(session, ">> Recording started.  Tap the camera button to stop and save.");
}

function stopRecording(ctx: ServerContext, session: PlayerSession): void {
  // Always forward the stop: the client is the source of truth and ignores it
  // when nothing is recording. It answers with record_saved / record_failed.
  ctx.sendCustomVariant(session, "OnMagnoliaRecord", "stop");
  if (active.has(session)) OnConsoleMessage(session, "Saving recording...");
}

/** Self-wrench banner button. */
export function isRecordButton(button: string): boolean {
  return button === "record_menu";
}

/** Returns true when the dialog belonged to the recorder. */
export function handleRecordDialogReturn(ctx: ServerContext, session: PlayerSession, dlg: string, kv: Record<string, string>): boolean {
  if (dlg.toLowerCase() !== RECORD_DIALOG) return false;
  const button = (kv.buttonClicked || "").trim();
  if (button === "record_start") startRecording(ctx, session, kv);
  else if (button === "record_stop") stopRecording(ctx, session);
  else if (button === "record_saved") {
    // Reported by the client after the file was handed to the browser.
    const was = active.get(session);
    active.delete(session);
    const length = /^\d{1,4}(:\d{2}){1,2}$/.test(kv.length ?? "") ? kv.length : "";
    const size = /^\d{1,6}\.\d$/.test(kv.size ?? "") ? kv.size : "";
    if (was || length) {
      const detail = length && size ? `  Length: ${length}, ${size} MB.` : "";
      OnConsoleMessage(session, `>> Recording saved to your device.${detail}`);
    }
  } else if (button === "record_failed") {
    if (active.delete(session)) OnConsoleMessage(session, "The recording could not be saved.");
  }
  return true;
}
