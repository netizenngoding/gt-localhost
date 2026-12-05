// ============================================================================
// MagnoliaRecorder.js — built-in screen recorder for the web client.
//
// The server opens the "Record" dialog (self-wrench banner) and sends
//   OnMagnoliaRecord | "start" | <audio 0/1>
//   OnMagnoliaRecord | "stop"
// through the uncompressed custom-variant channel (GameSDK.onPacket).
// While recording, a native camera button with a minutes badge sits under
// FRIENDS in the HUD; tapping it stops and saves. Every stop (button, dialog,
// error) is reported back to the server as a magnolia_record dialog_return.
//
// Stability rules:
//  - Only one recording at a time; a second "start" is ignored.
//  - No time limit. MediaRecorder writes 1 s chunks, so an encoder error still
//    keeps everything recorded so far and saves it.
//  - Every step is wrapped: a failure tears down cleanly and never touches the game.
// ============================================================================
(function (global) {
  "use strict";

  var VIDEO_BPS = 2000000;
  var AUDIO_BPS = 128000;
  var FPS = 30;

  var state = null; // { recorder, stream, chunks, mime, startedAt, hadAudio, saved, bytes, watchdog }

  // --------------------------------------------------------------------------
  // Game sound tap. SDL creates a new AudioBufferSourceNode for every sound and
  // connects it to ctx.destination. While recording, those connections are also
  // routed into a MediaStreamDestination so the sound ends up in the video.
  // --------------------------------------------------------------------------
  var lastAudioContext = null;
  var taps = typeof WeakMap === "function" ? new WeakMap() : null;
  var tapping = false;
  (function patchAudioConnect() {
    var AN = global.AudioNode;
    if (!AN || !AN.prototype || AN.prototype._magnoliaRecPatched) return;
    var origConnect = AN.prototype.connect;
    AN.prototype.connect = function (dest) {
      var result = origConnect.apply(this, arguments);
      try {
        var ctx = this.context;
        if (ctx && dest === ctx.destination) {
          lastAudioContext = ctx;
          if (tapping && taps) {
            var tap = taps.get(ctx);
            if (tap) origConnect.call(this, tap);
          }
        }
      } catch (_e) {}
      return result;
    };
    AN.prototype._magnoliaRecPatched = true;
    AN.prototype._magnoliaOrigConnect = origConnect;
  })();

  function gameAudioContext() {
    try {
      if (global.SDL && global.SDL.audioContext) return global.SDL.audioContext;
    } catch (_e) {}
    return lastAudioContext;
  }

  function audioTap() {
    var ctx = gameAudioContext();
    if (!ctx || !taps || typeof ctx.createMediaStreamDestination !== "function") return null;
    // A suspended context produces no samples, and MediaRecorder then waits for
    // the audio track forever: record video only instead.
    if (ctx.state !== "running") return null;
    var tap = taps.get(ctx);
    if (!tap) {
      tap = ctx.createMediaStreamDestination();
      // Silent keep-alive: with no sound playing the track would emit nothing and
      // stall the whole recording. A zero constant keeps samples flowing.
      try {
        if (typeof ctx.createConstantSource === "function") {
          var keep = ctx.createConstantSource();
          keep.offset.value = 0;
          AudioNodeConnect(keep, tap);
          keep.start();
        } else {
          var osc = ctx.createOscillator();
          var mute = ctx.createGain();
          mute.gain.value = 0;
          AudioNodeConnect(osc, mute);
          AudioNodeConnect(mute, tap);
          osc.start();
        }
      } catch (_e) {}
      taps.set(ctx, tap);
    }
    return tap;
  }

  // The keep-alive must not go through the patched connect (it is not game sound).
  function AudioNodeConnect(node, dest) {
    try {
      var orig = global.AudioNode && global.AudioNode.prototype._magnoliaOrigConnect;
      if (orig && node instanceof global.AudioNode) orig.call(node, dest);
      else node.connect(dest);
    } catch (_e) {
      node.connect(dest);
    }
  }

  // --------------------------------------------------------------------------
  // Native HUD column (MENU / CHAT / FRIENDS / gems), compact layout.
  //  - The three native buttons are drawn a bit smaller and stacked tighter,
  //    centred on their original column, like the official compact HUD.
  //  - While recording, a camera button (built with the game's own
  //    CreateOverlayButtonEntity, like FRIENDS) sits between FRIENDS and the gem
  //    counter, with a small blinking red dot. Tapping it stops and saves.
  //  - The gem counter (GemTouch + BuxEnt) moves down under the last button, so
  //    nothing overlaps.
  // Leaving a world destroys the GameMenu; the keeper re-applies everything to
  // the new one. Every step is guarded: a failure only skips one beat.
  // --------------------------------------------------------------------------
  var HUD_NAME = "MagRecordBtn";
  var HUD_FILE = "interface/large/gui_record_button.rttex";
  var DOT_FILE = "interface/large/gui_record_badge.rttex";
  var REC_ART = { w: 141, h: 138 }; // gui_record_button.rttex, same as friend_button
  var COMPACT = 0.8;                 // button size vs the native layout
  var GAP_FACTOR = 0.55;             // spacing vs the native layout
  var COLUMN = ["MENU", "CHAT", "FRIENDS"];
  var GEM_PARTS = ["GemTouch", "BuxEnt"];

  var hud = { btn: null, dot: null, blink: false };
  var lay = { menuPtr: 0, base: null, applied: {}, keeper: 0 };

  function sdkReady() {
    var sdk = global.GameSDK;
    return !!(sdk && sdk.ready !== false && typeof sdk.entity === "function" && global.Module && global.Module.wasmTable);
  }

  function clock(sec) {
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    var mm = (m < 10 ? "0" : "") + m, ss = (s < 10 ? "0" : "") + s;
    return h ? h + ":" + mm + ":" + ss : mm + ":" + ss;
  }

  function alive(ent) {
    try { return !!(ent && ent.ptr); } catch (_e) { return false; }
  }

  function near(a, b) { return Math.abs(a - b) < 0.5; }

  // Native (unscaled) geometry of the column, read once per GameMenu.
  function captureBase(menu) {
    var base = { items: {}, gems: {} };
    for (var i = 0; i < COLUMN.length; i++) {
      var e = menu.find(COLUMN[i]);
      if (!e.ptr) return null;
      var p = e.position, s = e.size, sc = e.scale;
      var k = sc && sc.x > 0 ? sc.x : 1;
      base.items[COLUMN[i]] = { x: p.x, y: p.y, w: s.width, h: s.height, scale: k, artW: s.width / k, artH: s.height / k };
    }
    for (var j = 0; j < GEM_PARTS.length; j++) {
      var g = menu.find(GEM_PARTS[j]);
      if (g.ptr) base.gems[GEM_PARTS[j]] = g.position;
    }
    var m = base.items.MENU, c = base.items.CHAT, f = base.items.FRIENDS;
    base.cx = f.x + f.w / 2;
    base.top = m.y;
    base.gap = Math.max(4, f.y - (c.y + c.h)) * GAP_FACTOR;
    base.recScale = f.scale * COMPACT;
    return base;
  }

  function place(ent, name, x, y, scale) {
    var a = lay.applied[name];
    var p = ent.position, sc = ent.scale;
    if (scale !== undefined && (!sc || Math.abs(sc.x - scale) > 0.001)) ent.scale = { x: scale, y: scale };
    if (!p || !near(p.x, x) || !near(p.y, y)) ent.position = { x: x, y: y };
    lay.applied[name] = { x: x, y: y, scale: scale };
    return a;
  }

  function removeRecordButton() {
    try {
      if (alive(hud.btn)) hud.btn.destroy();
    } catch (_e) {}
    hud.btn = hud.dot = null;
  }

  function buildRecordButton(menu, x, y, scale) {
    var btn = menu.addOverlayButton({
      name: HUD_NAME,
      file: HUD_FILE,
      x: x,
      y: y,
      scale: scale,
      onClick: function () {
        stop("button");
      },
    });
    if (!btn.ptr) return;
    var size = btn.size || { width: REC_ART.w * scale, height: REC_ART.h * scale };
    // Small red dot on the tile's top-left corner (no text); layout() blinks it.
    var d = Math.max(12, Math.round(size.width * 0.28));
    hud.btn = btn;
    hud.dot = btn.addOverlayBg({ name: "MagRecordDot", file: DOT_FILE, x: d / 3, y: d / 3, width: d, height: d });
  }

  function layout() {
    var menu = global.GameSDK.entity("GameMenu");
    var menuPtr = menu.ptr;
    if (!menuPtr) {
      // Not in a world: the old menu (and our button) went with it.
      lay.menuPtr = 0; lay.base = null; lay.applied = {};
      hud.btn = hud.dot = null;
      return;
    }
    if (menuPtr !== lay.menuPtr || !lay.base) {
      lay.menuPtr = menuPtr;
      lay.applied = {};
      hud.btn = hud.dot = null;
      lay.base = captureBase(menu);
      if (!lay.base) return;
    }
    var base = lay.base;
    var y = base.top;
    for (var i = 0; i < COLUMN.length; i++) {
      var name = COLUMN[i], b = base.items[name], e = menu.find(name);
      if (!e.ptr) continue;
      // The game re-laid this button out on its own: take its values as the new base.
      var a = lay.applied[name], sc = e.scale;
      if (a && sc && Math.abs(sc.x - a.scale) > 0.001) {
        lay.base = null;
        return;
      }
      var s = b.scale * COMPACT, w = b.artW * s, h = b.artH * s;
      place(e, name, base.cx - w / 2, y, s);
      y += h + base.gap;
    }

    if (state) {
      var rs = base.recScale, rw = REC_ART.w * rs, rh = REC_ART.h * rs;
      if (!alive(hud.btn)) buildRecordButton(menu, base.cx - rw / 2, y, rs);
      else place(hud.btn, HUD_NAME, base.cx - rw / 2, y, rs);
      y += rh + base.gap;
      if (alive(hud.dot)) {
        hud.blink = !hud.blink;
        hud.dot.visible = hud.blink;
      }
    } else if (hud.btn) {
      removeRecordButton();
    }

    // Gem counter goes right under the last button.
    var gemTop = base.gems.GemTouch ? base.gems.GemTouch.y : y;
    var shift = y + 2 - gemTop;
    for (var j = 0; j < GEM_PARTS.length; j++) {
      var gname = GEM_PARTS[j], gb = base.gems[gname], ge = menu.find(gname);
      if (gb && ge.ptr) place(ge, gname, gb.x, gb.y + shift);
    }
  }

  function hudKeep() {
    if (!sdkReady()) return;
    try {
      layout();
    } catch (err) {
      console.warn("[Recorder] HUD:", err);
    }
  }

  function hudShow() {
    hudKeep();
  }

  function hudHide() {
    removeRecordButton();
    hudKeep();
  }

  // The compact column is always on; the record button follows `state`.
  if (!lay.keeper) lay.keeper = setInterval(hudKeep, 500);


  // Short native notice (the game's own centred text overlay).
  function notice(text) {
    try {
      if (sdkReady() && typeof global.GameSDK.toast === "function" && global.GameSDK.toast(text)) return;
    } catch (_e) {}
    console.log("[Recorder] " + text);
  }

  // Tell the server what happened so the console log and the Record dialog
  // stay in step, whichever side stopped the recording.
  function report(what, extra) {
    try {
      var eng = global.RmlUiEngine;
      if (eng && eng.wasm && typeof eng.wasm.sendPacket === "function") {
        eng.wasm.sendPacket(2, "action|dialog_return\ndialog_name|magnolia_record\nbuttonClicked|record_" + what + "\n" + (extra || ""));
      }
    } catch (_e) {}
  }

  function refocusGame() {
    try {
      var c = document.getElementById("canvas");
      if (c && typeof c.focus === "function") c.focus();
    } catch (_e) {}
  }

  // --------------------------------------------------------------------------
  // Recording (no time limit: it runs until the camera button or the Record
  // dialog stops it). 1 s chunks are kept as Blobs, which the browser may page
  // out to disk, so long recordings do not sit in the JS heap.
  // --------------------------------------------------------------------------
  function pickMime() {
    var MR = global.MediaRecorder;
    var list = [
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm",
      "video/mp4;codecs=avc1,mp4a",
      "video/mp4",
    ];
    for (var i = 0; i < list.length; i++) {
      try {
        if (MR.isTypeSupported(list[i])) return list[i];
      } catch (_e) {}
    }
    return "";
  }

  function supported() {
    var c = document.getElementById("canvas");
    return !!(global.MediaRecorder && c && typeof c.captureStream === "function");
  }

  // startedAt lets a video-only restart (stall guard) keep the original clock.
  function start(wantAudio, startedAt) {
    if (state) return; // already recording
    if (!supported()) {
      notice("Recording is not supported in this browser.");
      report("failed");
      return;
    }
    var canvas = document.getElementById("canvas");
    var stream, tap = null;
    try {
      stream = canvas.captureStream(FPS);
      if (wantAudio) {
        tap = audioTap();
        if (tap) {
          var tracks = tap.stream.getAudioTracks();
          for (var i = 0; i < tracks.length; i++) stream.addTrack(tracks[i]);
          tapping = true;
        }
      }
    } catch (err) {
      console.warn("[Recorder] capture failed:", err);
      tapping = false;
      notice("Could not start recording.");
      report("failed");
      return;
    }

    var mime = pickMime();
    var recorder;
    try {
      var opts = { videoBitsPerSecond: VIDEO_BPS };
      if (tap) opts.audioBitsPerSecond = AUDIO_BPS;
      if (mime) opts.mimeType = mime;
      recorder = new global.MediaRecorder(stream, opts);
    } catch (err) {
      try {
        recorder = new global.MediaRecorder(stream);
        mime = recorder.mimeType || "";
      } catch (err2) {
        console.warn("[Recorder] MediaRecorder failed:", err2);
        stopTracks(stream);
        tapping = false;
        notice("Could not start recording.");
        report("failed");
        return;
      }
    }

    var st = {
      recorder: recorder,
      stream: stream,
      chunks: [],
      mime: mime || recorder.mimeType || "video/webm",
      startedAt: startedAt || Date.now(),
      hadAudio: !!tap,
      saved: false,
      bytes: 0,
      watchdog: 0,
    };
    state = st;

    recorder.ondataavailable = function (ev) {
      if (ev.data && ev.data.size > 0) {
        st.chunks.push(ev.data);
        st.bytes += ev.data.size;
      }
    };
    recorder.onerror = function (ev) {
      console.warn("[Recorder] error:", ev && ev.error);
      stop("error");
    };
    recorder.onstop = function () {
      finish(st);
    };

    try {
      recorder.start(1000);
    } catch (err) {
      console.warn("[Recorder] start failed:", err);
      state = null;
      stopTracks(stream);
      tapping = false;
      notice("Could not start recording.");
      report("failed");
      return;
    }
    // Stall guard: if nothing has been encoded after 4 s, the sound track is
    // blocking the encoder. Restart video-only, keeping the same clock.
    st.watchdog = setTimeout(function () {
      if (state !== st || st.bytes > 0) return;
      discard(st);
      if (st.hadAudio) {
        start(false, st.startedAt);
        notice("Recording continues without sound.");
      } else {
        notice("Recording failed.");
        report("failed");
      }
    }, 4000);
    hudShow();
    if (!startedAt && wantAudio && !tap) notice("Recording without sound.");
  }

  function stopTracks(stream) {
    try {
      var tr = stream.getVideoTracks();
      // Audio tracks belong to the shared tap; only the canvas track is ours to stop.
      for (var i = 0; i < tr.length; i++) tr[i].stop();
    } catch (_e) {}
  }

  function discard(st) {
    st.saved = true;
    if (state === st) state = null;
    clearTimeout(st.watchdog);
    tapping = false;
    try {
      if (st.recorder.state !== "inactive") st.recorder.stop();
    } catch (_e) {}
    stopTracks(st.stream);
    st.chunks = [];
    hudHide();
  }

  function stop(_reason) {
    var st = state;
    if (!st) return;
    clearTimeout(st.watchdog);
    tapping = false;
    hudHide();
    try {
      if (st.recorder.state !== "inactive") {
        st.recorder.stop(); // onstop -> finish()
        return;
      }
    } catch (_e) {}
    finish(st);
  }

  function finish(st) {
    if (st.saved) return;
    st.saved = true;
    if (state === st) state = null;
    clearTimeout(st.watchdog);
    tapping = false;
    stopTracks(st.stream);
    hudHide();
    var secs = Math.max(0, Math.round((Date.now() - st.startedAt) / 1000));
    if (!st.chunks.length) {
      notice("Nothing was recorded.");
      report("failed");
      return;
    }
    try {
      var type = (st.mime || "video/webm").split(";")[0];
      var blob = new Blob(st.chunks, { type: type });
      st.chunks = [];
      var ext = type.indexOf("mp4") !== -1 ? "mp4" : "webm";
      var d = new Date();
      var pad = function (n) { return (n < 10 ? "0" : "") + n; };
      var name =
        "Magnolia_" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) +
        "_" + pad(d.getHours()) + "-" + pad(d.getMinutes()) + "-" + pad(d.getSeconds()) + "." + ext;
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        try { document.body.removeChild(a); } catch (_e) {}
        URL.revokeObjectURL(url);
      }, 120000);
      report("saved", "length|" + clock(secs) + "\nsize|" + (blob.size / 1048576).toFixed(1) + "\n");
    } catch (err) {
      console.warn("[Recorder] save failed:", err);
      notice("Could not save the recording.");
      report("failed");
    }
    refocusGame();
  }

  // Leaving the page while recording loses the video: ask first.
  global.addEventListener("beforeunload", function (ev) {
    if (!state) return;
    ev.preventDefault();
    ev.returnValue = "";
    return "";
  });

  function onRecordPacket(args) {
    var cmd = args && typeof args[1] === "string" ? args[1] : "";
    if (cmd === "start") {
      start(String(args[2]) !== "0");
    } else if (cmd === "stop") {
      stop("server");
    }
  }

  function register() {
    if (global.GameSDK && typeof global.GameSDK.onPacket === "function") {
      global.GameSDK.onPacket("OnMagnoliaRecord", onRecordPacket);
      return true;
    }
    return false;
  }
  if (!register()) {
    var tries = 0;
    var iv = setInterval(function () {
      if (register() || ++tries > 100) clearInterval(iv);
    }, 100);
  }

  global.MagnoliaRecorder = {
    start: function (audio) { start(audio !== false); },
    stop: stop,
    isRecording: function () { return !!state; },
  };
})(window);
