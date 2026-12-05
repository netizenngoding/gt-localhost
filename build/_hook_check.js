
      // Report client-side failures (WASM aborts, GL resets, JS errors) to the
      // server so logs/client.err.log shows why the game died. Never throws.
      (function () {
        var sent = 0;
        // Ring buffer of the newest console lines: a fatal exit usually prints the
        // reason first, so the crash report has to carry that context.
        var recent = [];
        function remember(kind, text) {
          try {
            recent.push(kind + ": " + String(text).slice(0, 400));
            if (recent.length > 40) recent.shift();
          } catch (e) {}
        }
        function post(kind, message, detail) {
          try {
            if (sent >= 400) return;
            sent++;
            if (kind === "error" || kind === "rejection") {
              detail = String(detail == null ? "" : detail) + "\n-- recent console --\n" + recent.join("\n");
            }
            var body = JSON.stringify({
              kind: kind,
              message: String(message == null ? "" : message).slice(0, 3000),
              detail: String(detail == null ? "" : detail).slice(0, 2900),
              href: location.href,
              t: new Date().toISOString()
            });
            if (navigator.sendBeacon) {
              navigator.sendBeacon("/api/client-error", body);
            } else {
              fetch("/api/client-error", { method: "POST", body: body, keepalive: true });
            }
          } catch (e) {}
        }
        // Emscripten aborts throw plain objects (ExitStatus) with no stack, so walk
        // their fields as well - that is how the real reason reaches the log.
        function describe(err) {
          try {
            if (err == null) return "";
            if (err.stack) return String(err.stack);
            var out = Object.prototype.toString.call(err);
            if (typeof err === "object") {
              var seen = [];
              for (var k in err) {
                try { seen.push(k + "=" + String(err[k])); } catch (x) {}
              }
              if (seen.length) out += " {" + seen.join(", ") + "}";
            }
            return out + " -> " + String(err);
          } catch (x) { return ""; }
        }
        window.addEventListener("error", function (e) {
          var err = e.error;
          post("error", e.message || (err && err.message) || "unknown",
            describe(err) + " <= " + ((e.filename || "") + ":" + e.lineno + ":" + e.colno));
        });
        window.addEventListener("unhandledrejection", function (e) {
          var r = e.reason;
          post("rejection", (r && r.message) || r || "unknown", (r && r.stack) || "");
        });
        function tap(orig, kind, keepOnly) {
          return function () {
            try {
              var parts = [];
              for (var i = 0; i < arguments.length; i++) parts.push(String(arguments[i]));
              var line = parts.join(" ");
              remember(kind, line);
              if (!keepOnly) post(kind, line, "");
            } catch (e) {}
            return orig.apply(console, arguments);
          };
        }
        var origError = console.error;
        console.error = tap(origError, "console.error");
        // Emscripten routes abort()/assert() text through console.warn, which is where
        // the actual reason a world kills the client shows up.
        var origWarn = console.warn;
        console.warn = tap(origWarn, "console.warn", true);
        // console.log/info only feed the ring buffer (too noisy to ship each line).
        var origLog = console.log;
        console.log = tap(origLog, "console.log", true);
        var origInfo = console.info;
        console.info = tap(origInfo, "console.info", true);
        // Heartbeat: ship the newest console lines every few seconds even when no
        // error handler fires, so a hard tab kill still leaves a trail on the server.
        var lastBeat = "";
        setInterval(function () {
          try {
            var tail = recent.slice(-12).join("\n");
            if (!tail || tail === lastBeat) return;
            lastBeat = tail;
            post("beat", "", tail);
          } catch (e) {}
        }, 3000);
      })();
    