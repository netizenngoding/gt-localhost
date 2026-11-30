import fs from "fs";

// Temporary wire tracer: every game packet in both directions with a millisecond
// timestamp, so a client crash can be matched against the traffic that caused it.
// Enabled with GT_PACKET_TRACE=1.
const ENABLED = process.env.GT_PACKET_TRACE === "1";
const MAX_BYTES = 12 * 1024 * 1024;
const FILE = "logs/packet_trace.log";

let queue: string[] = [];
let flushTimer: NodeJS.Timeout | null = null;
let started = false;

function ensureFile(): void {
  if (started) return;
  started = true;
  try {
    if (fs.statSync(FILE).size > MAX_BYTES) fs.writeFileSync(FILE, "");
  } catch {
    try { fs.writeFileSync(FILE, ""); } catch {}
  }
}

function stamp(): string {
  return new Date().toISOString().slice(11, 23);
}

export function packetTraceEnabled(): boolean {
  return ENABLED;
}

export function traceMark(text: string): void {
  if (!ENABLED) return;
  ensureFile();
  queue.push(stamp() + " # " + text);
}

export function tracePacket(dir: "C" | "S", peer: number, payload: Buffer): void {
  if (!ENABLED) return;
  ensureFile();
  const cap = payload.length > 2400 ? 2400 : payload.length;
  const head = payload.subarray(0, cap).toString("hex") + (payload.length > cap ? ".." : "");
  queue.push(stamp() + " " + dir + " p" + peer + " len=" + payload.length + " " + head);
  if (queue.length > 8000) queue.splice(0, queue.length - 8000);
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    const out = queue.join("\n") + "\n";
    queue = [];
    try { fs.appendFileSync(FILE, out); } catch {}
  }, 500);
  if (typeof flushTimer.unref === "function") flushTimer.unref();
}
