import fs from "node:fs";
const src = fs.readFileSync("build/gtworld_lib.rs", "utf8");
const start = src.indexOf("fn get_extra_tile_data");
const nextFn = src.indexOf("\n    fn ", start + 10);
const body = src.slice(start, nextFn);
console.log("bodyLen", body.length, "nextFn", nextFn);
const pos: Array<{ t: number; i: number }> = [];
const caseRe = /(\d+) => \{/g; let m;
while ((m = caseRe.exec(body))) pos.push({ t: Number(m[1]), i: m.index });
console.log("cases", pos.map((p) => p.t).join(","));
for (let k = 0; k < pos.length; k++) {
  const code = body.slice(pos[k].i, k + 1 < pos.length ? pos[k + 1].i : body.length);
  const ops: string[] = [];
  const opRe = /data\s*\.\s*(read_u8|read_u16|read_u32|read_i32|read_f32|read_exact)\s*\(\)|data\s*\.\s*set_position\(\s*data\s*\.\s*position\(\)\s*\+\s*(\d+)\s*\)/g;
  let om;
  while ((om = opRe.exec(code))) ops.push(om[2] ? "skip" + om[2] : om[1].replace("read_", ""));
  const loops: string[] = [];
  const loopRe = /for _ in 0\.\.([^\{;]{1,40})\{/g; let lm;
  while ((lm = loopRe.exec(code))) loops.push(lm[1].replace(/\s+/g, ""));
  console.log(pos[k].t + ": [" + ops.join(" ") + "]" + (loops.length ? " loops:" + loops.join("|") : ""));
}