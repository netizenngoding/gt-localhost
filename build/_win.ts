import * as fs from "fs";
const b = fs.readFileSync(process.argv[2]);
const db = JSON.parse(fs.readFileSync("build/items_v26.json", "utf8"));
const at = new Map<number, number>(db.acts as [number, number][]);
const nm = new Map<number, string>(db.names as [number, string][]);
at.set(12610, 17); nm.set(12610, "Harvest String Lights");
at.set(7522, 17); nm.set(7522, "Waterslide");
const u16 = (o: number) => b.readUInt16LE(o); const u32 = (o: number) => b.readUInt32LE(o);
const A = 25103, B = 27808, T = 332;
const valid = (p: number) => { if (p + 8 > b.length) return false; const fg = u16(p), bg = u16(p + 2); return (fg === 0 || at.has(fg)) && (bg === 0 || at.has(bg)); };
const layers: Map<number, { c: number; p: number; k: number }>[] = [];
let front = new Map<number, { c: number; p: number; k: number }>(); front.set(A, { c: 0, p: -1, k: 0 });
for (let i = 0; i < T; i++) {
  const nxt = new Map<number, { c: number; p: number; k: number }>();
  for (const [p, st] of front) {
    for (let k = 0; k <= 40; k++) {
      const adv = 8 + k; const q = p + adv;
      if (q > B) break;
      if (q !== B && !valid(q)) continue;
      if (q === B && i !== T - 1) continue;
      const c = st.c + (k > 0 || (q !== B && i < T - 1 && false) ? (k > 0 ? 1 : 0) : 0);
      const e = nxt.get(q);
      if (!e || c < e.c) nxt.set(q, { c, p, k });
    }
  }
  layers.push(nxt); front = nxt;
  if (front.size === 0) { console.log("dead at tile", i, "pos", A); break; }
  console.log("layer", i, "states", front.size, "bestCost", Math.min(...[...front.values()].map(v => v.c)));
}
console.log("final", JSON.stringify(front.get(B)));
const path: string[] = [];
let cur = B;
for (let i = layers.length - 1; i >= 0; i--) { const st = layers[i].get(cur); if (!st) { path.push("MISSING at " + cur); break; } if (st.k > 0) path.push(`tile${i + 3049}@${st.p} fg=${u16(st.p)}(${nm.get(u16(st.p)) ?? "?"}) extraK=${st.k} nextTile bytes=${b.subarray(st.p + 8, st.p + 8 + st.k).toString("hex")}`); cur = st.p; }
console.log("deviations\n" + path.join("\n"));