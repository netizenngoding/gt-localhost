const fs = require("node:fs");
const w = JSON.parse(fs.readFileSync("data_store/worlds.json", "utf8"));
const keys = Array.isArray(w) ? null : Object.keys(w);
console.log("top:", keys ? keys.slice(0,8).join(",") : "array len " + w.length);
const arr = Array.isArray(w) ? w : (w.worlds || w.data || null);
console.log("worlds type:", Array.isArray(arr) ? "array " + arr.length : typeof arr);
const sample = Array.isArray(arr) ? arr[0] : arr && Object.values(arr)[0];
console.log("world keys:", sample ? Object.keys(sample).join(",") : "none");
console.log("names:", (Array.isArray(arr) ? arr : Object.values(arr)).map(x => x.name).slice(0, 12).join(","));