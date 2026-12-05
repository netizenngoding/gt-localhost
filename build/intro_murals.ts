/**
 * Paints the intro murals with the server's own world renderer (real block
 * sprites, weather and spread rules) plus avatars drawn by the game's wasm
 * (1:1 with the client).  Run: node build/run_intro_murals.cjs [only]
 */
import fs from "node:fs";
import path from "node:path";
import { createCanvas, loadImage, type Canvas } from "@napi-rs/canvas";
import { ItemDatabase } from "../server/database/items";
import { ItemIconRenderer } from "../server/items/iconRenderer";
import { renderWorldBaseLayer } from "../server/world/render_world";
import { getWasmAvatarRenderer, type WasmAvatarRenderer } from "../server/world/wasm_avatar_renderer";
import type { WorldInstance } from "../server/database/world";

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, process.env.MURAL_OUT || "public/intro-assets/murals");

type Db = ItemDatabase;
let db: Db;

function id(name: string): number {
  const d = db.nameIndex.get(name.toLowerCase());
  if (!d) throw new Error(`no item "${name}"`);
  return d.id;
}

class Scene {
  w: number; h: number;
  world: WorldInstance;
  avatars: Array<{ x: number; y: number; flip: boolean; clothes: string[]; skin?: number; pose?: number; expr?: number; scale?: number }> = [];
  constructor(w: number, h: number, weather = 0) {
    this.w = w; this.h = h;
    const tiles = [];
    for (let i = 0; i < w * h; i++) tiles.push({ fg: 0, bg: 0, parentIndex: 0, flags: 0 });
    this.world = {
      name: "MAGNOLIAINTRO", width: w, height: h, tiles: tiles as any, objects: [], lastObjectUid: 0,
      weatherId: weather, ownerUserId: 0, spawnX: 0, spawnY: 0, peers: new Set(),
    } as WorldInstance;
  }
  fg(x: number, y: number, name: string | number) { this.at(x, y, (t) => (t.fg = typeof name === "number" ? name : id(name))); }
  bg(x: number, y: number, name: string | number) { this.at(x, y, (t) => (t.bg = typeof name === "number" ? name : id(name))); }
  at(x: number, y: number, f: (t: any) => void) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) f(this.world.tiles[y * this.w + x]); }
  rect(x0: number, y0: number, x1: number, y1: number, layer: "fg" | "bg", name: string) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this[layer](x, y, name);
  }
  player(x: number, y: number, clothes: string[], o: { flip?: boolean; skin?: number; pose?: number; expr?: number; scale?: number } = {}) {
    this.avatars.push({ x, y, flip: !!o.flip, clothes, skin: o.skin, pose: o.pose, expr: o.expr, scale: o.scale });
  }
}

function slotsFor(clothes: string[]): number[] {
  const s = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (const c of clothes) {
    const d = db.get(id(c))!;
    const t = d.actionType === 107 ? 9 : (d as any).clothingType;
    if (t >= 0 && t <= 9) s[t] = d.id;
  }
  return s;
}

function paint(ctx: any, av: WasmAvatarRenderer, sc: Scene): Canvas {
  const base = renderWorldBaseLayer(ctx, sc.world, av, Date.now());
  const W = base.width, H = base.height, tile = W / sc.w;
  const c = createCanvas(W, H);
  const g = c.getContext("2d");
  g.drawImage(base, 0, 0);
  g.imageSmoothingEnabled = false;
  for (const a of sc.avatars) {
    const sp = av.render({ skinColor: a.skin, hairColor: 0xffffffff, slots: slotsFor(a.clothes), expression: a.expr ?? 0,
      chatExpression: a.expr ?? 0, pose: a.pose ?? 0, flipX: a.flip }, "player");
    const k = (tile / 32) * (a.scale ?? 1);
    // (x, y) = tile the feet stand in; anchor is the sprite's feet/centre point
    const cx = (a.x + 0.5) * tile, fy = (a.y + 1) * tile;
    g.drawImage(sp.canvas, cx - sp.anchorX * k, fy - sp.anchorY * k, sp.canvas.width * k, sp.canvas.height * k);
  }
  return c;
}

async function main() {
  db = await ItemDatabase.loadFromUpstreamOrCache(ROOT);
  if (process.argv[2] === "find") {
    for (const q of process.argv.slice(3)) {
      const hits = [...db.nameIndex.values()].filter((d) => d.name.toLowerCase().includes(q.toLowerCase()) && !d.name.endsWith(" Seed"));
      console.log(q + ": " + hits.slice(0, 25).map((d) => `${d.id}=${d.name}`).join(" | "));
    }
    process.exit(0);
  }
  const ctx = { rootDir: ROOT, itemsDb: db, itemIcons: new ItemIconRenderer(db, ROOT), sessions: new Set(), findAccountByUserId: () => null };
  const av = await getWasmAvatarRenderer(ROOT, db);
  fs.mkdirSync(OUT, { recursive: true });
  const { scenes } = require(path.join(ROOT, "build/intro_scenes.cjs"));
  const only = process.argv[2];
  const { canvasToRttex } = require(path.join(ROOT, "build/rttex_write.cjs"));
  const save = async (name: string, c: Canvas) => {
    const file = path.join(OUT, `${name}.rttex`);
    fs.writeFileSync(file, canvasToRttex(c));
    if (process.env.MURAL_PNG) fs.writeFileSync(path.join(OUT, `${name}.png`), await c.encode("png"));
    console.log(name, c.width + "x" + c.height, fs.statSync(file).size);
  };
  for (const [name, build] of Object.entries(scenes) as Array<[string, (S: typeof Scene, id: (n: string) => number) => Scene]>) {
    if (only && name !== only) continue;
    const sc = build(Scene, id) as Scene & { finish?: () => void };
    sc.finish?.();
    await save(name, paint(ctx, av, sc));
  }
  if (!only || only === "extras") {
    // Magnolia wordmark (tree logo), trimmed to its opaque bounds.
    const logoSrc = process.env.MAGNOLIA_LOGO || path.join(ROOT, "build/magnolia_tree_logo.png");
    const img = await loadImage(fs.readFileSync(logoSrc));
    const t = createCanvas(img.width, img.height);
    t.getContext("2d").drawImage(img, 0, 0);
    const px = t.getContext("2d").getImageData(0, 0, img.width, img.height).data;
    let x0 = img.width, y0 = img.height, x1 = 0, y1 = 0;
    for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
      if (px[(y * img.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    const lw = 1400, lh = Math.round(((y1 - y0 + 1) / (x1 - x0 + 1)) * lw);
    const logo = createCanvas(lw, lh);
    const lg = logo.getContext("2d");
    lg.imageSmoothingQuality = "high";
    lg.drawImage(img, x0, y0, x1 - x0 + 1, y1 - y0 + 1, 0, 0, lw, lh);
    await save("logo", logo);

    // The logo's tree crown and its little leaf become the intro's emblems
    // (they replace the reference video's stars).
    const lp = lg.getImageData(0, 0, lw, lh).data;
    const meta: Record<string, number[]> = { logo: [0, 0, lw, lh] };
    const cutout = async (name: string, keep: (x: number, y: number) => boolean) => {
      let a = lw, b = lh, c = 0, d = 0;
      const mask = new Uint8Array(lw * lh);
      for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
        const o = (y * lw + x) * 4, r = lp[o], gg = lp[o + 1], bb = lp[o + 2];
        if (lp[o + 3] > 8 && gg > r + 25 && gg > bb + 25 && keep(x, y)) {
          mask[y * lw + x] = 1;
          if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y;
        }
      }
      // Fill highlights inside the shape (white glints are not green).
      for (let y = b; y <= d; y++) {
        let l = -1, r = -1;
        for (let x = a; x <= c; x++) if (mask[y * lw + x]) { if (l < 0) l = x; r = x; }
        for (let x = l; l >= 0 && x <= r; x++) if (lp[(y * lw + x) * 4 + 3] > 8) mask[y * lw + x] = 1;
      }
      const pad = 4, cw = c - a + 1 + pad * 2, ch = d - b + 1 + pad * 2;
      const out = createCanvas(cw, ch);
      const og = out.getContext("2d");
      const im = og.createImageData(cw, ch);
      for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) {
        if (!mask[y * lw + x]) continue;
        const s = (y * lw + x) * 4, t2 = ((y - b + pad) * cw + (x - a + pad)) * 4;
        for (let k = 0; k < 4; k++) im.data[t2 + k] = lp[s + k];
      }
      og.putImageData(im, 0, 0);
      meta[name] = [a - pad, b - pad, cw, ch];
      await save(name, out);
    };
    await cutout("crown", (x, y) => y < lh * 0.5 && x > lw * 0.5);
    await cutout("leaf", (x, y) => y > lh * 0.35 && x < lw * 0.6);
    fs.writeFileSync(path.join(OUT, "logo.json"), JSON.stringify(meta));

    // Item icons used as flying elements: 32x32 cells, one row.
    const names = (require(path.join(ROOT, "build/intro_scenes.cjs")).icons as string[]);
    const sheet = createCanvas(32 * names.length, 32);
    const sg = sheet.getContext("2d");
    const index: Record<string, number> = {};
    for (let i = 0; i < names.length; i++) {
      const n = names[i];
      const itemId = n.endsWith(" Seed") ? id(n.slice(0, -5)) + 1 : id(n);
      const icon = await loadImage(ctx.itemIcons.getIconPng(itemId));
      sg.drawImage(icon, i * 32, 0, 32, 32);
      index[n] = i;
    }
    await save("icons", sheet);
    fs.writeFileSync(path.join(OUT, "icons.json"), JSON.stringify(index));
  }
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
