// ============================================================================
// MagnoliaIntro.js - MagnoliaPS cinematic intro, Growtopia assets only.
//
// Every picture is an .rttex decoded here in the browser:
//   intro-assets/murals/*.rttex  six murals painted by build/intro_murals.ts with
//                                the server's world renderer: real block sprites,
//                                weather and avatars drawn by the game's own wasm
//   murals/logo.rttex            the MagnoliaPS tree wordmark
//   murals/crown.rttex, leaf     the tree crown and leaf cut from that logo; they
//                                take the place of the reference video's stars
//   murals/icons.rttex           item icons (Gems, World Lock, Legendary Wings...)
// Sounds are Growtopia's own wavs.
//
// Timeline (15.27 s, same beats as the reference breakdown):
//   0.40  six item icons pop in a row, flash white
//   1.20  they slide into one green leaf with a gold/green flare
//   1.80  the leaf swells into the tree-crown portal, first mural inside
//   1.95  six murals, each a slow camera push, zoom-blur cuts
//  10.30  push-in, rewind flashes, the art folds back into the crown portal
//  11.15  the crown shrinks to the leaf
//  11.55  the leaf lands on the MagnoliaPS logo, which pops in and holds
//
// Performance: the murals are decoded once into ImageBitmaps and every frame is a
// handful of drawImage calls straight onto the visible canvas (no full-screen
// readbacks, no shadowBlur).  The canvas renders at the size it is shown at,
// capped at 1920 wide, and steps down if frames run long.
// ============================================================================
(function (global) {
  "use strict";

  var W = 1920, H = 1080;            // logical coordinates
  var DURATION = 15.27;
  var BG = "rgb(24,24,37)";
  var BASE = "intro-assets/";
  var MW = 1600, MH = 960;           // mural size

  // ---------------------------------------------------------------- RTTEX ----
  function inflate(bytes) {
    var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
    return new Response(stream).arrayBuffer();
  }

  // RTPACK (zlib) or bare RTTXTR -> { img: ImageBitmap (original size), w, h }
  async function loadRttex(url) {
    var res = await fetch(url);
    if (!res.ok) throw new Error("missing " + url);
    var buf = new Uint8Array(await res.arrayBuffer());
    var inner = buf;
    if (String.fromCharCode.apply(null, buf.subarray(0, 6)) === "RTPACK") inner = new Uint8Array(await inflate(buf.subarray(32)));
    if (String.fromCharCode.apply(null, inner.subarray(0, 6)) !== "RTTXTR") throw new Error("not rttex: " + url);
    var dv = new DataView(inner.buffer, inner.byteOffset, inner.byteLength);
    var aH = dv.getInt32(8, true), aW = dv.getInt32(12, true);
    var oH = dv.getInt32(20, true) || aH, oW = dv.getInt32(24, true) || aW;
    var bpp = (inner.length - 124) / (aW * aH);
    var px = new Uint8ClampedArray(oW * oH * 4);
    for (var y = 0; y < oH; y++) {
      var sRow = 124 + (aH - 1 - y) * aW * bpp, dRow = y * oW * 4;   // rows are stored bottom-up
      if (bpp === 4) { px.set(inner.subarray(sRow, sRow + oW * 4), dRow); continue; }
      for (var x = 0; x < oW; x++) {
        var s = sRow + x * bpp, o = dRow + x * 4;
        px[o] = inner[s]; px[o + 1] = inner[s + 1]; px[o + 2] = inner[s + 2]; px[o + 3] = 255;
      }
    }
    var img = await createImageBitmap(new ImageData(px, oW, oH));
    return { img: img, w: oW, h: oH };
  }

  var MURALS = ["garden", "builders", "jungle", "castle", "hearts", "hero"];
  var FILES = { logo: "murals/logo.rttex", crown: "murals/crown.rttex", leaf: "murals/leaf.rttex", icons: "murals/icons.rttex" };
  MURALS.forEach(function (m) { FILES[m] = "murals/" + m + ".rttex"; });
  var SOUNDS = { swoosh: "audio/swoosh.wav", magic: "audio/magic.wav", boom: "audio/bigboom.wav", up: "audio/levelup.wav", hit: "audio/boom.wav" };

  var A = null;           // loaded textures
  var META = null;        // crown / leaf boxes inside the logo
  var ICONS = null;       // icon name -> cell
  var main = null, g = null, scale = 1;
  var glowGold = null, glowGreen = null, glowWhite = null, iconWhite = null, crownWhite = null;
  var portalC = null, pg = null;

  // ------------------------------------------------------------- helpers -----
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function k01(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
  function lerp(a, b, u) { return a + (b - a) * u; }
  var E = {
    in2: function (x) { return x * x; },
    in3: function (x) { return x * x * x; },
    out3: function (x) { return 1 - Math.pow(1 - x, 3); },
    io3: function (x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; },
    outBack: function (x) { var c = 1.70158, c3 = c + 1; return 1 + c3 * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); },
  };
  function canvas(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

  // Soft radial light, made once (replaces shadowBlur, which is slow).
  function glowSprite(rgb) {
    var c = canvas(256, 256), x = c.getContext("2d");
    var gr = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, "rgba(" + rgb + ",1)");
    gr.addColorStop(0.35, "rgba(" + rgb + ",0.45)");
    gr.addColorStop(1, "rgba(" + rgb + ",0)");
    x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
    return c;
  }
  // White silhouette of an image (for the flash beats).
  function silhouette(L) {
    var c = canvas(L.w, L.h), x = c.getContext("2d");
    x.drawImage(L.img, 0, 0);
    x.globalCompositeOperation = "source-in";
    x.fillStyle = "#fff"; x.fillRect(0, 0, L.w, L.h);
    return c;
  }
  function glow(c, cx, cy, size, alpha) {
    if (alpha <= 0.003) return;
    g.globalAlpha = alpha; g.globalCompositeOperation = "lighter";
    g.drawImage(c, cx - size / 2, cy - size / 2, size, size);
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
  }
  function drawImg(img, cx, cy, w, h, alpha) {
    if (alpha <= 0.003) return;
    g.globalAlpha = alpha;
    g.drawImage(img, cx - w / 2, cy - h / 2, w, h);
    g.globalAlpha = 1;
  }

  // ------------------------------------------------------------- murals ------
  // Camera per mural: focus point in mural pixels, zoom from -> to (1 = cover).
  var CAM = {
    garden:   { x0: 860, y0: 560, x1: 870, y1: 600, z0: 1.05, z1: 1.45 },
    builders: { x0: 980, y0: 470, x1: 760, y1: 470, z0: 1.15, z1: 1.35 },
    jungle:   { x0: 700, y0: 560, x1: 900, y1: 560, z0: 1.1, z1: 1.3 },
    castle:   { x0: 800, y0: 520, x1: 800, y1: 470, z0: 1.0, z1: 1.22 },
    hearts:   { x0: 800, y0: 600, x1: 800, y1: 560, z0: 1.05, z1: 1.32 },
    hero:     { x0: 760, y0: 560, x1: 780, y1: 520, z0: 1.75, z1: 1.12 },
  };
  var COVER = Math.max(W / MW, H / MH);
  // Draws mural `name` at camera progress u, optionally zoomed by `push` and
  // with a cheap zoom blur (a few scaled copies of the same bitmap).
  function mural(name, u, push, blur, alpha) {
    var L = A[name], c = CAM[name];
    var e = E.io3(clamp(u, 0, 1)) * 0.85 + clamp(u, 0, 1.2) * 0.15;
    var z = COVER * lerp(c.z0, c.z1, e) * (push || 1);
    var fx = lerp(c.x0, c.x1, e), fy = lerp(c.y0, c.y1, e);
    var dw = MW * z, dh = MH * z;
    // keep the mural edges off screen
    var ox = clamp(W / 2 - fx * z, W - dw, 0), oy = clamp(H / 2 - fy * z, H - dh, 0);
    g.imageSmoothingEnabled = false;        // pixel art stays crisp
    g.globalAlpha = alpha == null ? 1 : alpha;
    g.drawImage(L.img, ox, oy, dw, dh);
    if (blur > 0.01) {
      var n = 4;
      for (var i = 1; i <= n; i++) {
        var k = 1 + blur * 0.09 * i;
        g.globalAlpha = (alpha == null ? 1 : alpha) * (0.5 / i) * Math.min(1, blur * 2);
        g.drawImage(L.img, W / 2 - (W / 2 - ox) * k, H / 2 - (H / 2 - oy) * k, dw * k, dh * k);
      }
    }
    g.globalAlpha = 1;
    g.imageSmoothingEnabled = true;
  }
  function vignette(a) {
    var gr = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 1.05);
    gr.addColorStop(0, "rgba(0,0,0,0)");
    gr.addColorStop(1, "rgba(10,8,24," + a + ")");
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  function flash(a, rgb) {
    if (a <= 0.003) return;
    g.fillStyle = "rgba(" + (rgb || "255,255,255") + "," + a + ")";
    g.fillRect(0, 0, W, H);
  }

  // Scene slots: start, end; the first starts inside the portal.
  var SLOTS = [
    ["garden", 1.80, 3.20], ["builders", 3.20, 4.00], ["jungle", 4.00, 5.00],
    ["castle", 5.00, 6.40], ["hearts", 6.40, 8.00], ["hero", 8.00, 10.55],
  ];
  function drawScenes(t) {
    for (var i = 0; i < SLOTS.length; i++) {
      var s = SLOTS[i];
      if (t < s[1] || t >= s[2]) continue;
      var u = (t - s[1]) / (s[2] - s[1]);
      var into = k01(t, s[1], s[1] + 0.22);        // blur settling after a cut
      var out = k01(t, s[2] - 0.16, s[2]);           // blur building before a cut
      var blur = i === 0 ? 0 : (1 - E.out3(into)) * 1.3;
      blur += E.in2(out) * 1.4;
      var push = 1 + (1 - E.out3(into)) * (i === 0 ? 0 : 0.18) + E.in3(out) * 0.25;
      if (i === SLOTS.length - 1) { blur = (1 - E.out3(into)) * 1.3; push = 1 + (1 - E.out3(into)) * 0.18; }
      mural(s[0], u, push, blur, 1);
      flash((1 - into) * (i === 0 ? 0 : 0.35));
      return s[0];
    }
    return null;
  }

  // Flying item icons (pixel art at 4x) for the hero shot and the logo hold.
  var FLOAT = [];
  (function () {
    var r = 7;
    function rnd() { r = (r * 16807) % 2147483647; return (r - 1) / 2147483646; }
    for (var i = 0; i < 22; i++) FLOAT.push({ x: rnd(), d: rnd(), s: 0.6 + rnd() * 0.9, w: rnd() * 6.28, k: Math.floor(rnd() * 100) });
  })();
  function floaters(t, t0, alpha, names) {
    if (alpha <= 0.01) return;
    g.imageSmoothingEnabled = false;
    for (var i = 0; i < FLOAT.length; i++) {
      var f = FLOAT[i], cell = ICONS[names[f.k % names.length]];
      var life = ((t - t0) * 0.16 * f.s + f.d) % 1;
      var x = f.x * W + Math.sin(t * 1.3 + f.w) * 30, y = H * (1.1 - life * 1.25);
      var sz = 44 + f.s * 34;
      g.globalAlpha = alpha * Math.min(1, life * 5) * Math.min(1, (1 - life) * 4) * 0.9;
      g.drawImage(A.icons.img, cell * 32, 0, 32, 32, x - sz / 2, y - sz / 2, sz, sz);
    }
    g.globalAlpha = 1;
    g.imageSmoothingEnabled = true;
  }

  // ------------------------------------------------------------- emblems -----
  var ROW = ["Gems", "World Lock", "Legendary Wings", "Magic Egg", "Diamond Lock", "Golden Pickaxe"];
  function drawIconRow(t) {
    if (t < 0.4 || t > 1.62) return;
    var collapse = E.in3(k01(t, 1.2, 1.55));
    g.imageSmoothingEnabled = false;
    for (var i = 0; i < ROW.length; i++) {
      var appear = E.outBack(k01(t, 0.4 + i * 0.07, 0.62 + i * 0.07));
      var x0 = W / 2 + (i - (ROW.length - 1) / 2) * 104;
      var x = lerp(x0, W / 2, collapse), y = H / 2 - Math.sin(t * 3 + i) * 4 * (1 - collapse);
      var sz = 72 * appear * (1 - collapse * 0.7);
      var a = clamp(appear, 0, 1) * (1 - k01(t, 1.45, 1.6));
      if (sz <= 1 || a <= 0) continue;
      glow(glowGold, x, y, sz * 2.4, a * 0.35);
      var cell = ICONS[ROW[i]];
      g.globalAlpha = a;
      g.drawImage(A.icons.img, cell * 32, 0, 32, 32, x - sz / 2, y - sz / 2, sz, sz);
      // white beat as they line up, then again as they fold in
      var white = Math.max(k01(t, 0.9, 1.05) * (1 - k01(t, 1.05, 1.25)), collapse);
      if (white > 0) {
        g.globalAlpha = a * white;
        g.drawImage(iconWhite, cell * 32, 0, 32, 32, x - sz / 2, y - sz / 2, sz, sz);
      }
    }
    g.globalAlpha = 1;
    g.imageSmoothingEnabled = true;
  }

  // The leaf that the icons fold into; it flares, then the crown takes over.
  function drawLeaf(t, cx, cy, w, alpha, whiteness) {
    var L = A.leaf, h = w * L.h / L.w;
    drawImg(L.img, cx, cy, w, h, alpha);
    if (whiteness > 0) drawImg(leafWhite, cx, cy, w, h, alpha * whiteness);
  }
  var leafWhite = null;
  function drawLeafBirth(t) {
    if (t < 1.42 || t > 1.9) return;
    var grow = E.out3(k01(t, 1.42, 1.62));
    var fl = k01(t, 1.5, 1.68) * (1 - k01(t, 1.72, 1.86));
    glow(glowGreen, W / 2, H / 2, lerp(120, 900, fl), 0.75 * fl);
    glow(glowGold, W / 2, H / 2, lerp(80, 620, fl), 0.6 * fl);
    // horizontal light streak
    if (fl > 0) {
      g.globalCompositeOperation = "lighter"; g.globalAlpha = fl * 0.8;
      g.drawImage(glowGold, W / 2 - 700 * fl, H / 2 - 10, 1400 * fl, 20);
      g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    }
    drawLeaf(t, W / 2, H / 2, 150 * grow, 1 - k01(t, 1.8, 1.9), 1 - k01(t, 1.5, 1.7));
  }

  // Crown-shaped window onto a mural. size = crown width in screen px.
  function crownPortal(size, drawInside, rimAlpha) {
    var C = A.crown, h = size * C.h / C.w;
    var pw = portalC.width, ph = portalC.height, s = pw / W;
    pg.setTransform(1, 0, 0, 1, 0, 0);
    pg.globalCompositeOperation = "source-over";
    pg.clearRect(0, 0, pw, ph);
    pg.setTransform(s, 0, 0, s, 0, 0);
    var keep = g; g = pg; drawInside(); g = keep;            // draw the mural into the portal layer
    pg.globalCompositeOperation = "destination-in";
    pg.drawImage(C.img, W / 2 - size / 2, H / 2 - h / 2, size, h);
    pg.globalCompositeOperation = "source-over";
    pg.setTransform(1, 0, 0, 1, 0, 0);
    if (rimAlpha > 0) {
      glow(glowGreen, W / 2, H / 2, size * 1.5, rimAlpha * 0.55);
      drawImg(crownWhite, W / 2, H / 2, size * 1.04, h * 1.06, rimAlpha);
    }
    g.drawImage(portalC, 0, 0, W, H);
  }

  // ------------------------------------------------------------- logo --------
  function drawLogo(t) {
    if (t < 11.1) return;
    var L = A.logo, M = META;
    var lw = 1220, k = lw / L.w, lh = L.h * k;
    var cx = W / 2, cy = H / 2 + 10;
    var leafX = cx - lw / 2 + (M.leaf[0] + M.leaf[2] / 2) * k, leafY = cy - lh / 2 + (M.leaf[1] + M.leaf[3] / 2) * k;
    // 11.15-11.55: the crown has shrunk; a lone leaf glows dim, then white
    var lone = k01(t, 11.1, 11.3) * (1 - k01(t, 11.75, 11.95));
    var white = k01(t, 11.35, 11.55);
    var fly = E.io3(k01(t, 11.55, 12.05));
    var lx = lerp(W / 2, leafX, fly), ly = lerp(H / 2, leafY, fly) - Math.sin(fly * Math.PI) * 90;
    var lwid = lerp(lerp(90, 160, white), M.leaf[2] * k, fly);
    // logo pop
    var pop = E.outBack(k01(t, 11.75, 12.35));
    var la = k01(t, 11.75, 11.95);
    var settle = k01(t, 12.4, 13.6);
    glow(glowGold, cx, cy, lerp(900, 2100, settle) * pop, la * lerp(0.55, 0.22, settle));
    glow(glowGreen, cx + lw * 0.25, cy - lh * 0.25, 900 * pop, la * lerp(0.45, 0.18, settle));
    if (la > 0) {
      var s = lerp(0.55, 1, pop), breathe = 1 + Math.sin((t - 12.4) * 1.6) * 0.006 * settle;
      drawImg(L.img, cx, cy, lw * s * breathe, lh * s * breathe, la);
      var shine = k01(t, 11.75, 12.0) * (1 - k01(t, 12.0, 12.6));
      if (shine > 0) {
        g.globalCompositeOperation = "lighter";
        drawImg(L.img, cx, cy, lw * s, lh * s, shine * 0.6);
        g.globalCompositeOperation = "source-over";
      }
    }
    if (lone > 0) {
      glow(glowWhite, lx, ly, 360 * (0.4 + white), lone * (0.25 + white * 0.5));
      drawLeaf(t, lx, ly, lwid, lone, white * (1 - fly));
    }
  }

  // ------------------------------------------------------------- frame -------
  function frame(t) {
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    g.fillStyle = BG; g.fillRect(0, 0, W, H);

    if (t < 1.8) {
      drawIconRow(t);
      drawLeafBirth(t);
    } else if (t < 1.97) {
      // the leaf swells into the tree-crown portal with the first mural inside
      var u = k01(t, 1.8, 1.97);
      glow(glowGold, W / 2, H / 2, lerp(500, 2600, u), 0.5 * (1 - u));
      crownPortal(lerp(170, 5200, Math.pow(u, 1.6)), function () { mural("garden", 0, 1.25 - u * 0.25, 0, 1); }, 1 - u);
      drawLeafBirth(t);
    } else if (t < 10.3) {
      var name = drawScenes(t);
      if (name === "hero") floaters(t, 8.0, k01(t, 8.4, 9.0), ["Gems", "Gems", "World Lock", "Diamond Lock", "Golden Block"]);
      vignette(0.45);
    } else if (t < 10.85) {
      // push-in on the hero, then rewind flashes back through the murals
      if (t < 10.55) {
        var p = k01(t, 10.3, 10.55);
        mural("hero", 1, 1 + E.in3(p) * 0.6, E.in2(p) * 1.6, 1);
      } else {
        var order = ["hearts", "castle", "jungle", "builders", "garden"];
        var q = k01(t, 10.55, 10.85), idx = Math.min(order.length - 1, Math.floor(q * order.length));
        mural(order[idx], 1 - q, 1.1, 1.2, 1);
        flash(0.35 + 0.3 * ((q * order.length) % 1), "255,240,200");
      }
      vignette(0.5);
    } else if (t < 11.15) {
      // the art folds back into the crown, which shrinks over the dark field
      var c = E.io3(k01(t, 10.85, 11.15));
      crownPortal(lerp(5200, 240, Math.pow(c, 0.45)), function () { mural("garden", 0, 1.15, 0.4 * (1 - c), 1); }, c);
    } else if (t < 11.3) {
      var d = k01(t, 11.15, 11.3);
      var C = A.crown, sz = lerp(240, 0, E.in2(d));
      drawImg(crownWhite, W / 2, H / 2, sz, sz * C.h / C.w, 1 - d);
      glow(glowGreen, W / 2, H / 2, sz * 2, 0.4 * (1 - d));
    }
    drawLogo(t);
    if (t >= 12.2) floaters(t, 12.2, 0.55 * k01(t, 12.2, 13.0), ["Gems", "Leaf Block", "Pastel Pink Flower Block", "Cherry Blossom Tree"]);
  }

  // ---------------------------------------------------------------- audio ----
  var ACUE = [
    [0.4, "magic", 0.35], [1.25, "swoosh", 0.5], [1.82, "boom", 0.6], [3.15, "swoosh", 0.35], [3.95, "swoosh", 0.35],
    [4.95, "swoosh", 0.35], [6.35, "swoosh", 0.35], [7.95, "swoosh", 0.35], [10.3, "swoosh", 0.5], [10.6, "hit", 0.4],
    [11.1, "magic", 0.35], [11.75, "up", 0.5],
  ];
  var ctxA = null, bufs = {}, nodes = [];
  async function loadSounds(base) {
    if (ctxA) return;
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return;
    ctxA = new AC();
    await Promise.all(Object.keys(SOUNDS).map(async function (k) {
      try {
        var r = await fetch(base + SOUNDS[k]);
        bufs[k] = await ctxA.decodeAudioData(await r.arrayBuffer());
      } catch (_e) {}
    }));
  }
  function playSounds() {
    if (!ctxA) return;
    if (ctxA.state === "suspended") ctxA.resume();
    var t0 = ctxA.currentTime + 0.05;
    ACUE.forEach(function (c) {
      var b = bufs[c[1]]; if (!b) return;
      var s = ctxA.createBufferSource(), gn = ctxA.createGain();
      s.buffer = b; gn.gain.value = c[2];
      s.connect(gn); gn.connect(ctxA.destination);
      s.start(t0 + c[0]); nodes.push(s);
    });
  }
  function stopSounds() { nodes.forEach(function (n) { try { n.stop(); } catch (_e) {} }); nodes = []; }

  // ------------------------------------------------------------- player ------
  var raf = 0, startAt = 0, onEnd = null, ready = null, maxW = 1920;

  async function load(base) {
    if (A) return A;
    if (ready) return ready;
    ready = (async function () {
      var out = {};
      var jobs = Object.keys(FILES).map(async function (k) { out[k] = await loadRttex(base + FILES[k]); });
      jobs.push(fetch(base + "murals/logo.json").then(function (r) { return r.json(); }).then(function (j) {
        META = j;
        // the crown/leaf boxes include a 4px pad from the cutout
      }));
      jobs.push(fetch(base + "murals/icons.json").then(function (r) { return r.json(); }).then(function (j) { ICONS = j; }));
      await Promise.all(jobs);
      A = out;
      glowGold = glowSprite("255,196,64");
      glowGreen = glowSprite("120,235,90");
      glowWhite = glowSprite("255,255,240");
      iconWhite = silhouette(A.icons);
      crownWhite = silhouette(A.crown);
      leafWhite = silhouette(A.leaf);
      return A;
    })();
    return ready;
  }

  // Backing store follows the displayed size (x devicePixelRatio), capped.
  function fit() {
    if (!main) return;
    var rect = main.getBoundingClientRect();
    var want = Math.round(Math.min(maxW, Math.max(640, (rect.width || W) * (global.devicePixelRatio || 1))));
    if (main.width !== want) {
      main.width = want; main.height = Math.round(want * H / W);
      portalC.width = Math.round(want / 2); portalC.height = Math.round(main.height / 2);
    }
    scale = main.width / W;
  }

  function mount(cv, opts) {
    opts = opts || {};
    BASE = opts.base || BASE;
    if (opts.maxWidth) maxW = opts.maxWidth;
    main = cv;
    g = main.getContext("2d", { alpha: false });
    portalC = canvas(W / 2, H / 2);
    pg = portalC.getContext("2d");
    fit();
    global.addEventListener("resize", fit);
  }

  function play(opts) {
    opts = opts || {};
    cancelAnimationFrame(raf); stopSounds();
    onEnd = opts.onEnd || null;
    fit();
    if (opts.sound !== false) playSounds();
    startAt = performance.now();
    var last = startAt, slow = 0;
    (function loop() {
      var now = performance.now(), t = (now - startAt) / 1000;
      // adaptive quality: sustained long frames step the resolution down
      var dt = now - last; last = now;
      slow = dt > 24 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 20 && maxW > 960) { maxW = Math.round(maxW * 0.75); slow = 0; fit(); }
      if (t >= DURATION) { frame(DURATION - 0.001); if (onEnd) onEnd(); return; }
      frame(t);
      raf = requestAnimationFrame(loop);
    })();
  }

  function stop() { cancelAnimationFrame(raf); stopSounds(); }

  global.MagnoliaIntro = {
    DURATION: DURATION,
    load: function (base) { return load(base || BASE); },
    loadSounds: function (base) { return loadSounds(base || BASE); },
    mount: mount,
    play: play,
    stop: stop,
    frame: function (t) { fit(); frame(t); },
    size: { w: W, h: H },
  };
})(window);
