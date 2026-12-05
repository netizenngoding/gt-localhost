import fs from "node:fs";
const src = fs.readFileSync("build/gtworld_lib.rs", "utf8");
console.log("len", src.length);
console.log("get_extra", src.indexOf("get_extra_tile_data"));
console.log("update_tile", src.indexOf("update_tile"));
const i = src.indexOf("\n            1 => {");
console.log("case1 at", i);
console.log(JSON.stringify(src.slice(i, i + 200)));