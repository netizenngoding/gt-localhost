
const WebSocket = require("ws");
const http = require("http");
const fs = require("fs");
const PORT = 9230;
http.get({ host: "127.0.0.1", port: PORT, path: "/json" }, (res) => {
  let body = "";
  res.on("data", (c) => (body += c));
  res.on("end", () => {
    const list = JSON.parse(body);
    const target = list[0];
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    let id = 0;
    const call = (method, params) => new Promise((resolve) => {
      const myId = ++id;
      const onMsg = (data) => {
        const m = JSON.parse(data);
        if (m.id === myId) { ws.off("message", onMsg); resolve(m.result); }
      };
      ws.on("message", onMsg);
      ws.send(JSON.stringify({ id: myId, method, params }));
    });
    ws.on("open", async () => {
      await call("Profiler.enable", {});
      await call("Profiler.setSamplingInterval", { interval: 200 });
      await call("Profiler.start", {});
      setTimeout(async () => {
        const { profile } = await call("Profiler.stop", {});
        fs.writeFileSync("logs/profile.json", JSON.stringify(profile));
        console.log("PROFILE_SAVED");
        process.exit(0);
      }, 20000);
    });
  });
});
