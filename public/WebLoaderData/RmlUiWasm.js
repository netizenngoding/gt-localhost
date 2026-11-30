// Real C++ RmlUi (compiled via Emscripten to WASM) runtime for Growtopia HUD/Dialogs.
// Wraps rmlui_wasm.js and overlays WebGL2-rendered RmlUi documents on top of the game canvas.
import rmluiModule from './rmlui/rmlui_wasm.js';

const RMLUI_CANVAS_ID = '__rmlui_gl_canvas__';

// Minimal DOM keyCode -> Rml::Input::KeyIdentifier mapping for text inputs & navigation
function domKeyToRmlKey(ev) {
  const k = ev.key;
  if (k === 'Backspace') return 66;     // KI_BACK
  if (k === 'Tab') return 67;           // KI_TAB
  if (k === 'Enter') return 70;         // KI_RETURN
  if (k === 'Escape') return 76;        // KI_ESCAPE
  if (k === ' ') return 1;              // KI_SPACE
  if (k === 'PageUp') return 79;        // KI_PRIOR
  if (k === 'PageDown') return 80;      // KI_NEXT
  if (k === 'End') return 81;           // KI_END
  if (k === 'Home') return 82;          // KI_HOME
  if (k === 'ArrowLeft') return 83;     // KI_LEFT
  if (k === 'ArrowUp') return 84;       // KI_UP
  if (k === 'ArrowRight') return 85;    // KI_RIGHT
  if (k === 'ArrowDown') return 86;     // KI_DOWN
  if (k === 'Delete') return 93;        // KI_DELETE
  const code = ev.keyCode || 0;
  if (code >= 48 && code <= 57) return 2 + (code - 48);   // KI_0..KI_9 (2..11)
  if (code >= 65 && code <= 90) return 12 + (code - 65);  // KI_A..KI_Z (12..37)
  return 0;
}

function domModifiersToRml(ev) {
  let m = 0;
  if (ev.ctrlKey) m |= 1;
  if (ev.shiftKey) m |= 2;
  if (ev.altKey) m |= 4;
  if (ev.metaKey) m |= 8;
  return m;
}

export class RmlUiNative {
  constructor() {
    this.ready = false;
    this.initPromise = null;
    this.mod = null;
    this.canvas = null;
    this.gl = null;
    this.dpr = 1;
    this.w = 0;
    this.h = 0;
    this.docs = new Map();        // path -> handle
    this.modalDocs = new Set();   // modal doc handles
    this.hudDocs = new Set();     // non-modal HUD doc handles
    this.docHandlers = new Map(); // docHandle -> { models, onEvent, isModal, visible, cacheKey, hasFormInputs }
    this.docPool = new Map();     // cacheKey -> { handle, normPath, hiddenIds }
    this.virtualFiles = new Map(); // virtual path -> Uint8Array
    this._fetchCache = new Map();  // path -> Uint8Array (game VFS resources)
    this._missingPaths = new Set();
    this._failedPaths = new Set();
    this._mountQueue = Promise.resolve();
    this._spritePreload = null;
    this.clientWasmExports = null;
    this.soundMuted = false;
    this._lastFrameAt = 0;
    this._needsRender = true;
    this._animUntil = 0;
    this._continuousAnim = false;
    this._timerIntervalMs = 0;
    this._timerTimeout = null;
    this._canvasVisible = true;
    this._coarsePointer = false;
    this._rafActive = false;
    this._hudBounds = [];
    this._hudBoundsDirty = true;
    this._glShadow = null;

    this._onFrame = this._onFrame.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);
    this._onMouseDown = this._onMouseDown.bind(this);
    this._onMouseUp = this._onMouseUp.bind(this);
    this._onWheel = this._onWheel.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onWindowMouseMove = this._onWindowMouseMove.bind(this);
    this._onWindowMouseDown = this._onWindowMouseDown.bind(this);
    this._onWindowMouseUp = this._onWindowMouseUp.bind(this);
    this._onWindowWheel = this._onWindowWheel.bind(this);
    this._onTouchStart = this._onTouchStart.bind(this);
    this._onTouchMove = this._onTouchMove.bind(this);
    this._onTouchEnd = this._onTouchEnd.bind(this);
  }

  init(clientWasmExports) {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this._doInit(clientWasmExports);
    return this.initPromise;
  }

  async _doInit(clientWasmExports) {
    if (!clientWasmExports && typeof window !== 'undefined') {
      if (window.NativeChatHeads && typeof window.NativeChatHeads.wasmExports === 'function') {
        clientWasmExports = window.NativeChatHeads.wasmExports();
      } else if (window.__RML_WASM_EXPORTS) {
        clientWasmExports = window.__RML_WASM_EXPORTS;
      }
    }
    this.clientWasmExports = clientWasmExports;

    let canvas = document.getElementById(RMLUI_CANVAS_ID);
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = RMLUI_CANVAS_ID;
      canvas.style.position = 'fixed';
      canvas.style.left = '0';
      canvas.style.top = '0';
      canvas.style.width = '100vw';
      canvas.style.height = '100vh';
      canvas.style.pointerEvents = 'none';
      canvas.style.zIndex = '10025';
      document.body.appendChild(canvas);
    }
    this.canvas = canvas;
    this._canvasVisible = false;
    canvas.style.display = 'none';
    try { this._coarsePointer = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); } catch (_e) {}
    this._resize();

    const glAttribs = {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
      majorVersion: 2,
      minorVersion: 0,
    };

    const Module = {
      canvas,
      locateFile: (path) => {
        if (path.endsWith('.wasm')) return new URL('./rmlui/' + path, import.meta.url).href;
        return path;
      },
      print: (...a) => console.log('[RmlUi]', ...a),
      printErr: (...a) => console.warn('[RmlUi]', ...a),
    };

    this.mod = await rmluiModule(Module);

    const ctxHandle = this.mod.GL.createContext(canvas, glAttribs);
    if (!ctxHandle) throw new Error('Failed to create WebGL2 context for RmlUi');
    this.ctxHandle = ctxHandle;
    this.mod.GL.makeContextCurrent(ctxHandle);
    const ctxObj = this.mod.GL.getContext(ctxHandle);
    this.gl = ctxObj && ctxObj.GLctx;
    if (!this.gl) throw new Error('RmlUi GL context is null');

    const fetchFnPtr = this.mod.addFunction(this._fetchCb.bind(this), 'iiii');
    this.mod._rml_set_fetch_callback(fetchFnPtr);

    const eventFnPtr = this.mod.addFunction(this._onNativeUiEvent.bind(this), 'viii');
    this.mod._rml_set_event_callback(eventFnPtr);

    const clickFnPtr = this.mod.addFunction(() => {
      if (this.soundMuted) return;
      try {
        const ex = this.clientWasmExports ||
          (window.NativeChatHeads && window.NativeChatHeads.wasmExports && window.NativeChatHeads.wasmExports()) ||
          window.__RML_WASM_EXPORTS;
        if (ex && typeof ex.rmlPlayClickSound === 'function') {
          ex.rmlPlayClickSound();
          return;
        }
        if (typeof window.playNativeVfsSfx === 'function') {
          const fsApi = (typeof window.FS !== 'undefined' && window.FS) || (window.Module && window.Module.FS);
          let played = false;
          if (fsApi && typeof fsApi.stat === 'function') {
            for (const p of ['/audio/click.wav', '/audio/switch.wav']) {
              try {
                fsApi.stat(p);
                window.playNativeVfsSfx(p);
                played = true;
                break;
              } catch (_) {}
            }
          }
          if (!played) window.playNativeVfsSfx('/audio/switch.wav');
        }
      } catch (e) { console.warn('[RmlUi] click sound err', e); }
    }, 'v');
    this.mod._rml_set_click_sound_callback(clickFnPtr);

    // _rml_init loads fonts synchronously through _fetchCb, before the UI
    // manifest is available. Prime this one required file asynchronously first.
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch('/branding/CenturyGothicBold.ttf', { signal: controller.signal });
        if (response.ok) {
          const font = new Uint8Array(await response.arrayBuffer());
          this._fetchCache.set('fonts/CenturyGothicBold.ttf', font);
        }
      } finally { clearTimeout(timer); }
    } catch (err) { console.warn('[RmlUi] Font preload failed', err); }

    const okInit = this.mod._rml_init();
    if (!okInit) throw new Error('RmlUi init failed');
    this._installGlStateShadow(this.gl);
    this.mod._rml_init_gl();

    this._resize();
    const namePtr = this._allocCString('gt');
    this.mod._rml_create_context(namePtr, this.w, this.h);
    this.mod._rml_free(namePtr);
    this._syncDpRatio();

    window.addEventListener('resize', () => this._resize());

    // Canvas listeners (active when modal dialog is open)
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    canvas.addEventListener('wheel', this._onWheel, { passive: false });
    window.addEventListener('keydown', this._onKeyDown, true);
    window.addEventListener('keyup', this._onKeyUp, true);

    // Window capture listeners for non-modal HUD widgets (#top_panel / #left_panel)
    window.addEventListener('mousemove', this._onWindowMouseMove, true);
    window.addEventListener('mousedown', this._onWindowMouseDown, true);
    window.addEventListener('mouseup', this._onWindowMouseUp, true);
    window.addEventListener('wheel', this._onWindowWheel, { capture: true, passive: false });
    // Mobile: mouse events are not reliably synthesized for DOM/canvas overlays.
    window.addEventListener('touchstart', this._onTouchStart, { capture: true, passive: false });
    window.addEventListener('touchmove', this._onTouchMove, { capture: true, passive: false });
    window.addEventListener('touchend', this._onTouchEnd, { capture: true, passive: false });
    window.addEventListener('touchcancel', this._onTouchEnd, { capture: true, passive: false });

    this.ready = true;
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        this._markDirty(true, 120);
      } else {
        this._clearTimerTick();
        this._setCanvasVisible(false);
      }
    });
    console.log('[RmlUi] Native Emscripten module ready');
    return this;
  }

  _installGlStateShadow(gl) {
    if (!gl || this._glShadow) return;
    const origGetParameter = gl.getParameter.bind(gl);
    const origIsEnabled = gl.isEnabled.bind(gl);
    const origCheckFramebufferStatus = gl.checkFramebufferStatus.bind(gl);
    const origBindVertexArray = gl.bindVertexArray.bind(gl);
    const origBindBuffer = gl.bindBuffer.bind(gl);
    const origDeleteBuffer = gl.deleteBuffer.bind(gl);
    const origBindFramebuffer = gl.bindFramebuffer.bind(gl);
    const origDeleteFramebuffer = gl.deleteFramebuffer.bind(gl);
    const origBindRenderbuffer = gl.bindRenderbuffer.bind(gl);
    const origDeleteRenderbuffer = gl.deleteRenderbuffer.bind(gl);
    const origFramebufferTexture2D = gl.framebufferTexture2D.bind(gl);
    const origFramebufferRenderbuffer = gl.framebufferRenderbuffer.bind(gl);
    const origRenderbufferStorage = gl.renderbufferStorage.bind(gl);
    const origRenderbufferStorageMultisample = gl.renderbufferStorageMultisample.bind(gl);
    const origActiveTexture = gl.activeTexture.bind(gl);
    const origBindTexture = gl.bindTexture.bind(gl);
    const origDeleteTexture = gl.deleteTexture.bind(gl);
    const origUseProgram = gl.useProgram.bind(gl);
    const origDeleteProgram = gl.deleteProgram.bind(gl);
    const origViewport = gl.viewport.bind(gl);
    const origScissor = gl.scissor.bind(gl);
    const origClearColor = gl.clearColor.bind(gl);
    const origColorMask = gl.colorMask.bind(gl);
    const origClearStencil = gl.clearStencil.bind(gl);
    const origStencilFunc = gl.stencilFunc.bind(gl);
    const origStencilFuncSeparate = gl.stencilFuncSeparate.bind(gl);
    const origStencilOp = gl.stencilOp.bind(gl);
    const origStencilOpSeparate = gl.stencilOpSeparate.bind(gl);
    const origStencilMask = gl.stencilMask.bind(gl);
    const origStencilMaskSeparate = gl.stencilMaskSeparate.bind(gl);
    const origBlendFunc = gl.blendFunc.bind(gl);
    const origBlendFuncSeparate = gl.blendFuncSeparate.bind(gl);
    const origBlendEquation = gl.blendEquation.bind(gl);
    const origBlendEquationSeparate = gl.blendEquationSeparate.bind(gl);
    const origBlendColor = gl.blendColor.bind(gl);
    const origEnable = gl.enable.bind(gl);
    const origDisable = gl.disable.bind(gl);

    const DEFAULT_VAO = {};
    const vaoIboMap = new WeakMap();
    const initVao = origGetParameter(gl.VERTEX_ARRAY_BINDING);
    vaoIboMap.set(initVao || DEFAULT_VAO, origGetParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING));

    const maxTexUnits = Math.max(16, origGetParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS) || 16);
    const tex2D = new Array(maxTexUnits).fill(null);

    const s = {
      curVao: initVao || null,
      arrayBuf: origGetParameter(gl.ARRAY_BUFFER_BINDING),
      pixelPackBuf: origGetParameter(gl.PIXEL_PACK_BUFFER_BINDING),
      pixelUnpackBuf: origGetParameter(gl.PIXEL_UNPACK_BUFFER_BINDING),
      drawFbo: origGetParameter(gl.DRAW_FRAMEBUFFER_BINDING),
      readFbo: origGetParameter(gl.READ_FRAMEBUFFER_BINDING),
      renderbuf: origGetParameter(gl.RENDERBUFFER_BINDING),
      activeTex: origGetParameter(gl.ACTIVE_TEXTURE) || gl.TEXTURE0,
      program: origGetParameter(gl.CURRENT_PROGRAM),
      viewportBox: new Int32Array(origGetParameter(gl.VIEWPORT) || [0, 0, this.w, this.h]),
      scissorBox: new Int32Array(origGetParameter(gl.SCISSOR_BOX) || [0, 0, this.w, this.h]),
      scissorBoxValid: true,
      clearColor: new Float32Array(origGetParameter(gl.COLOR_CLEAR_VALUE) || [0, 0, 0, 0]),
      colorMask: Array.from(origGetParameter(gl.COLOR_WRITEMASK) || [true, true, true, true]),
      blendColor: new Float32Array(origGetParameter(gl.BLEND_COLOR) || [0, 0, 0, 0]),
      blendEqRgb: origGetParameter(gl.BLEND_EQUATION_RGB),
      blendEqAlpha: origGetParameter(gl.BLEND_EQUATION_ALPHA),
      blendSrcRgb: origGetParameter(gl.BLEND_SRC_RGB),
      blendDstRgb: origGetParameter(gl.BLEND_DST_RGB),
      blendSrcAlpha: origGetParameter(gl.BLEND_SRC_ALPHA),
      blendDstAlpha: origGetParameter(gl.BLEND_DST_ALPHA),
      stencilClear: origGetParameter(gl.STENCIL_CLEAR_VALUE) | 0,
      stencilFunc: origGetParameter(gl.STENCIL_FUNC),
      stencilRef: origGetParameter(gl.STENCIL_REF) | 0,
      stencilMask: origGetParameter(gl.STENCIL_VALUE_MASK) >>> 0,
      stencilFail: origGetParameter(gl.STENCIL_FAIL),
      stencilZFail: origGetParameter(gl.STENCIL_PASS_DEPTH_FAIL),
      stencilZPass: origGetParameter(gl.STENCIL_PASS_DEPTH_PASS),
      stencilWriteMask: origGetParameter(gl.STENCIL_WRITEMASK) >>> 0,
      stencilBackFunc: origGetParameter(gl.STENCIL_BACK_FUNC),
      stencilBackRef: origGetParameter(gl.STENCIL_BACK_REF) | 0,
      stencilBackMask: origGetParameter(gl.STENCIL_BACK_VALUE_MASK) >>> 0,
      stencilBackFail: origGetParameter(gl.STENCIL_BACK_FAIL),
      stencilBackZFail: origGetParameter(gl.STENCIL_BACK_PASS_DEPTH_FAIL),
      stencilBackZPass: origGetParameter(gl.STENCIL_BACK_PASS_DEPTH_PASS),
      stencilBackWriteMask: origGetParameter(gl.STENCIL_BACK_WRITEMASK) >>> 0,
      fboStatusMap: new WeakMap(),
      fboStencilBitsMap: new WeakMap(),
      defaultFboStencilBits: origGetParameter(gl.STENCIL_BITS) | 0,
      enabledCaps: new Map(),
      staticCaps: new Map(),
    };

    for (const cap of [
      gl.SCISSOR_TEST, gl.STENCIL_TEST, gl.BLEND, gl.CULL_FACE,
      gl.DEPTH_TEST, gl.DITHER, gl.POLYGON_OFFSET_FILL,
      gl.SAMPLE_ALPHA_TO_COVERAGE, gl.SAMPLE_COVERAGE, gl.RASTERIZER_DISCARD,
    ]) {
      s.enabledCaps.set(cap, !!origIsEnabled(cap));
    }
    for (const pname of [
      gl.MAX_TEXTURE_SIZE, gl.MAX_RENDERBUFFER_SIZE, gl.MAX_VIEWPORT_DIMS,
      gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS, gl.MAX_TEXTURE_IMAGE_UNITS,
      gl.MAX_VERTEX_ATTRIBS, gl.MAX_SAMPLES, gl.RED_BITS, gl.GREEN_BITS,
      gl.BLUE_BITS, gl.ALPHA_BITS, gl.DEPTH_BITS,
    ]) {
      if (pname !== undefined) s.staticCaps.set(pname, origGetParameter(pname));
    }

    const activeFboFor = (target) => (target === gl.READ_FRAMEBUFFER ? s.readFbo : s.drawFbo);

    gl.bindVertexArray = (vao) => {
      s.curVao = vao || null;
      return origBindVertexArray(vao);
    };
    gl.bindBuffer = (target, buf) => {
      const b = buf || null;
      if (target === gl.ARRAY_BUFFER) s.arrayBuf = b;
      else if (target === gl.ELEMENT_ARRAY_BUFFER) vaoIboMap.set(s.curVao || DEFAULT_VAO, b);
      else if (target === gl.PIXEL_PACK_BUFFER) s.pixelPackBuf = b;
      else if (target === gl.PIXEL_UNPACK_BUFFER) s.pixelUnpackBuf = b;
      return origBindBuffer(target, buf);
    };
    gl.deleteBuffer = (buf) => {
      if (buf) {
        if (s.arrayBuf === buf) s.arrayBuf = null;
        if (s.pixelPackBuf === buf) s.pixelPackBuf = null;
        if (s.pixelUnpackBuf === buf) s.pixelUnpackBuf = null;
        const key = s.curVao || DEFAULT_VAO;
        if (vaoIboMap.get(key) === buf) vaoIboMap.set(key, null);
      }
      return origDeleteBuffer(buf);
    };
    gl.bindFramebuffer = (target, fb) => {
      const f = fb || null;
      if (target === gl.FRAMEBUFFER) { s.drawFbo = f; s.readFbo = f; }
      else if (target === gl.DRAW_FRAMEBUFFER) s.drawFbo = f;
      else if (target === gl.READ_FRAMEBUFFER) s.readFbo = f;
      return origBindFramebuffer(target, fb);
    };
    gl.deleteFramebuffer = (fb) => {
      if (fb) {
        if (s.drawFbo === fb) s.drawFbo = null;
        if (s.readFbo === fb) s.readFbo = null;
        s.fboStatusMap.delete(fb);
        s.fboStencilBitsMap.delete(fb);
      }
      return origDeleteFramebuffer(fb);
    };
    gl.bindRenderbuffer = (target, rb) => {
      if (target === gl.RENDERBUFFER) s.renderbuf = rb || null;
      return origBindRenderbuffer(target, rb);
    };
    gl.deleteRenderbuffer = (rb) => {
      if (rb && s.renderbuf === rb) s.renderbuf = null;
      s.fboStatusMap = new WeakMap();
      s.fboStencilBitsMap = new WeakMap();
      return origDeleteRenderbuffer(rb);
    };
    gl.framebufferTexture2D = (target, att, textarget, tex, level) => {
      const f = activeFboFor(target);
      if (f) { s.fboStatusMap.delete(f); s.fboStencilBitsMap.delete(f); }
      return origFramebufferTexture2D(target, att, textarget, tex, level);
    };
    gl.framebufferRenderbuffer = (target, att, rbtarget, rb) => {
      const f = activeFboFor(target);
      if (f) { s.fboStatusMap.delete(f); s.fboStencilBitsMap.delete(f); }
      return origFramebufferRenderbuffer(target, att, rbtarget, rb);
    };
    gl.renderbufferStorage = (target, fmt, w, h) => {
      s.fboStatusMap = new WeakMap();
      s.fboStencilBitsMap = new WeakMap();
      return origRenderbufferStorage(target, fmt, w, h);
    };
    gl.renderbufferStorageMultisample = (target, samples, fmt, w, h) => {
      s.fboStatusMap = new WeakMap();
      s.fboStencilBitsMap = new WeakMap();
      return origRenderbufferStorageMultisample(target, samples, fmt, w, h);
    };
    gl.activeTexture = (unit) => {
      s.activeTex = unit;
      return origActiveTexture(unit);
    };
    gl.bindTexture = (target, tex) => {
      if (target === gl.TEXTURE_2D) {
        const idx = s.activeTex - gl.TEXTURE0;
        if (idx >= 0 && idx < tex2D.length) tex2D[idx] = tex || null;
      }
      return origBindTexture(target, tex);
    };
    gl.deleteTexture = (tex) => {
      if (tex) {
        for (let i = 0; i < tex2D.length; i++) if (tex2D[i] === tex) tex2D[i] = null;
      }
      return origDeleteTexture(tex);
    };
    gl.useProgram = (prog) => {
      s.program = prog || null;
      return origUseProgram(prog);
    };
    gl.deleteProgram = (prog) => {
      if (prog && s.program === prog) s.program = null;
      return origDeleteProgram(prog);
    };
    gl.viewport = (x, y, w, h) => {
      s.viewportBox[0] = x | 0; s.viewportBox[1] = y | 0;
      s.viewportBox[2] = w | 0; s.viewportBox[3] = h | 0;
      return origViewport(x, y, w, h);
    };
    gl.scissor = (x, y, w, h) => {
      s.scissorBox[0] = x | 0; s.scissorBox[1] = y | 0;
      s.scissorBox[2] = w | 0; s.scissorBox[3] = h | 0;
      s.scissorBoxValid = true;
      return origScissor(x, y, w, h);
    };
    gl.clearColor = (r, g, b, a) => {
      s.clearColor[0] = r; s.clearColor[1] = g; s.clearColor[2] = b; s.clearColor[3] = a;
      return origClearColor(r, g, b, a);
    };
    gl.colorMask = (r, g, b, a) => {
      s.colorMask[0] = !!r; s.colorMask[1] = !!g; s.colorMask[2] = !!b; s.colorMask[3] = !!a;
      return origColorMask(r, g, b, a);
    };
    gl.clearStencil = (v) => {
      s.stencilClear = v | 0;
      return origClearStencil(v);
    };
    gl.stencilFunc = (func, ref, mask) => {
      s.stencilFunc = func; s.stencilRef = ref | 0; s.stencilMask = mask >>> 0;
      s.stencilBackFunc = func; s.stencilBackRef = ref | 0; s.stencilBackMask = mask >>> 0;
      return origStencilFunc(func, ref, mask);
    };
    gl.stencilFuncSeparate = (face, func, ref, mask) => {
      if (face === gl.FRONT || face === gl.FRONT_AND_BACK) {
        s.stencilFunc = func; s.stencilRef = ref | 0; s.stencilMask = mask >>> 0;
      }
      if (face === gl.BACK || face === gl.FRONT_AND_BACK) {
        s.stencilBackFunc = func; s.stencilBackRef = ref | 0; s.stencilBackMask = mask >>> 0;
      }
      return origStencilFuncSeparate(face, func, ref, mask);
    };
    gl.stencilOp = (fail, zfail, zpass) => {
      s.stencilFail = fail; s.stencilZFail = zfail; s.stencilZPass = zpass;
      s.stencilBackFail = fail; s.stencilBackZFail = zfail; s.stencilBackZPass = zpass;
      return origStencilOp(fail, zfail, zpass);
    };
    gl.stencilOpSeparate = (face, fail, zfail, zpass) => {
      if (face === gl.FRONT || face === gl.FRONT_AND_BACK) {
        s.stencilFail = fail; s.stencilZFail = zfail; s.stencilZPass = zpass;
      }
      if (face === gl.BACK || face === gl.FRONT_AND_BACK) {
        s.stencilBackFail = fail; s.stencilBackZFail = zfail; s.stencilBackZPass = zpass;
      }
      return origStencilOpSeparate(face, fail, zfail, zpass);
    };
    gl.stencilMask = (mask) => {
      const m = mask >>> 0;
      s.stencilWriteMask = m;
      s.stencilBackWriteMask = m;
      return origStencilMask(mask);
    };
    gl.stencilMaskSeparate = (face, mask) => {
      const m = mask >>> 0;
      if (face === gl.FRONT || face === gl.FRONT_AND_BACK) s.stencilWriteMask = m;
      if (face === gl.BACK || face === gl.FRONT_AND_BACK) s.stencilBackWriteMask = m;
      return origStencilMaskSeparate(face, mask);
    };
    gl.blendFunc = (src, dst) => {
      s.blendSrcRgb = src; s.blendSrcAlpha = src;
      s.blendDstRgb = dst; s.blendDstAlpha = dst;
      return origBlendFunc(src, dst);
    };
    gl.blendFuncSeparate = (srcRgb, dstRgb, srcA, dstA) => {
      s.blendSrcRgb = srcRgb; s.blendDstRgb = dstRgb;
      s.blendSrcAlpha = srcA; s.blendDstAlpha = dstA;
      return origBlendFuncSeparate(srcRgb, dstRgb, srcA, dstA);
    };
    gl.blendEquation = (mode) => {
      s.blendEqRgb = mode; s.blendEqAlpha = mode;
      return origBlendEquation(mode);
    };
    gl.blendEquationSeparate = (rgb, alpha) => {
      s.blendEqRgb = rgb; s.blendEqAlpha = alpha;
      return origBlendEquationSeparate(rgb, alpha);
    };
    gl.blendColor = (r, g, b, a) => {
      s.blendColor[0] = r; s.blendColor[1] = g; s.blendColor[2] = b; s.blendColor[3] = a;
      return origBlendColor(r, g, b, a);
    };
    gl.enable = (cap) => {
      s.enabledCaps.set(cap, true);
      return origEnable(cap);
    };
    gl.disable = (cap) => {
      s.enabledCaps.set(cap, false);
      return origDisable(cap);
    };
    gl.isEnabled = (cap) => {
      if (s.enabledCaps.has(cap)) return s.enabledCaps.get(cap);
      const val = !!origIsEnabled(cap);
      s.enabledCaps.set(cap, val);
      return val;
    };
    gl.checkFramebufferStatus = (target) => {
      const f = activeFboFor(target);
      if (!f) return gl.FRAMEBUFFER_COMPLETE;
      const cached = s.fboStatusMap.get(f);
      if (cached !== undefined) return cached;
      const status = origCheckFramebufferStatus(target);
      s.fboStatusMap.set(f, status);
      return status;
    };
    // RmlGL3 calls CheckGLError after nearly every draw/state call (~120-200x/frame).
    // Skipping those synchronous GPU drains post-init removes IPC stalls completely.
    gl.getError = () => 0;

    gl.getParameter = (pname) => {
      switch (pname) {
        case gl.ELEMENT_ARRAY_BUFFER_BINDING: {
          const vaoKey = s.curVao || DEFAULT_VAO;
          if (!vaoIboMap.has(vaoKey)) {
            const cur = origGetParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING);
            vaoIboMap.set(vaoKey, cur);
            return cur;
          }
          return vaoIboMap.get(vaoKey);
        }
        case gl.ARRAY_BUFFER_BINDING: return s.arrayBuf;
        case gl.VERTEX_ARRAY_BINDING: return s.curVao;
        case gl.PIXEL_PACK_BUFFER_BINDING: return s.pixelPackBuf;
        case gl.PIXEL_UNPACK_BUFFER_BINDING: return s.pixelUnpackBuf;
        case gl.DRAW_FRAMEBUFFER_BINDING: return s.drawFbo;
        case gl.READ_FRAMEBUFFER_BINDING: return s.readFbo;
        case gl.RENDERBUFFER_BINDING: return s.renderbuf;
        case gl.ACTIVE_TEXTURE: return s.activeTex;
        case gl.TEXTURE_BINDING_2D: {
          const idx = s.activeTex - gl.TEXTURE0;
          return idx >= 0 && idx < tex2D.length ? tex2D[idx] : null;
        }
        case gl.CURRENT_PROGRAM: return s.program;
        case gl.VIEWPORT: return s.viewportBox;
        case gl.SCISSOR_BOX:
          if (!s.scissorBoxValid) {
            s.scissorBox.set(origGetParameter(gl.SCISSOR_BOX) || s.viewportBox);
            s.scissorBoxValid = true;
          }
          return s.scissorBox;
        case gl.COLOR_CLEAR_VALUE: return s.clearColor;
        case gl.COLOR_WRITEMASK: return s.colorMask;
        case gl.BLEND_COLOR: return s.blendColor;
        case gl.BLEND_EQUATION_RGB: return s.blendEqRgb;
        case gl.BLEND_EQUATION_ALPHA: return s.blendEqAlpha;
        case gl.BLEND_SRC_RGB: return s.blendSrcRgb;
        case gl.BLEND_DST_RGB: return s.blendDstRgb;
        case gl.BLEND_SRC_ALPHA: return s.blendSrcAlpha;
        case gl.BLEND_DST_ALPHA: return s.blendDstAlpha;
        case gl.STENCIL_CLEAR_VALUE: return s.stencilClear;
        case gl.STENCIL_FUNC: return s.stencilFunc;
        case gl.STENCIL_REF: return s.stencilRef;
        case gl.STENCIL_VALUE_MASK: return s.stencilMask;
        case gl.STENCIL_FAIL: return s.stencilFail;
        case gl.STENCIL_PASS_DEPTH_FAIL: return s.stencilZFail;
        case gl.STENCIL_PASS_DEPTH_PASS: return s.stencilZPass;
        case gl.STENCIL_WRITEMASK: return s.stencilWriteMask;
        case gl.STENCIL_BACK_FUNC: return s.stencilBackFunc;
        case gl.STENCIL_BACK_REF: return s.stencilBackRef;
        case gl.STENCIL_BACK_VALUE_MASK: return s.stencilBackMask;
        case gl.STENCIL_BACK_FAIL: return s.stencilBackFail;
        case gl.STENCIL_BACK_PASS_DEPTH_FAIL: return s.stencilBackZFail;
        case gl.STENCIL_BACK_PASS_DEPTH_PASS: return s.stencilBackZPass;
        case gl.STENCIL_BACK_WRITEMASK: return s.stencilBackWriteMask;
        case gl.STENCIL_BITS:
          if (!s.drawFbo) return s.defaultFboStencilBits;
          if (s.fboStencilBitsMap.has(s.drawFbo)) return s.fboStencilBitsMap.get(s.drawFbo);
          {
            const bits = origGetParameter(gl.STENCIL_BITS) | 0;
            s.fboStencilBitsMap.set(s.drawFbo, bits);
            return bits;
          }
        default:
          if (s.staticCaps.has(pname)) return s.staticCaps.get(pname);
          return origGetParameter(pname);
      }
    };
    this._glShadow = s;
  }

  _computeDpScale() {
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    return Math.max(0.52, Math.min(1.18, Math.min(h / 680, w / 1180)));
  }

  _syncDpRatio() {
    if (!this.mod || !this.mod._rml_set_dp_ratio) return;
    const ratio = this._computeDpScale() * this.dpr;
    this.mod._rml_set_dp_ratio(ratio);
  }

  _resize() {
    const maxDpr = this._coarsePointer ? 1 : 2;
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, maxDpr));
    this.dpr = dpr;
    const w = Math.floor(window.innerWidth * dpr);
    const h = Math.floor(window.innerHeight * dpr);
    this.canvas.width = w;
    this.canvas.height = h;
    this.w = w;
    this.h = h;
    if (this._glShadow) this._glShadow.scissorBoxValid = false;
    if (this.mod && this.ready) {
      this.mod._rml_resize(w, h);
      this._syncDpRatio();
    }
    if (this.gl) this.gl.viewport(0, 0, w, h);
    this._invalidateHudBounds();
    this._markDirty(true, 100);
  }

  _setCanvasVisible(visible) {
    const next = !!visible;
    if (this._canvasVisible === next || !this.canvas) return;
    this._canvasVisible = next;
    this.canvas.style.display = next ? 'block' : 'none';
  }

  _invalidateHudBounds() {
    this._hudBoundsDirty = true;
  }

  _updateHudBounds() {
    this._hudBoundsDirty = false;
    if (!this.ready || this.hudDocs.size === 0) {
      this._hudBounds = [];
      return;
    }
    const pad = Math.ceil(8 * this.dpr);
    const boxes = [];
    const probeIds = ['gems_panel', 'events_panel', 'ftueButtonPanel', 'activeAuctionButtonPanel', 'right_panel'];
    for (const h of this.hudDocs) {
      for (const id of probeIds) {
        const r = this.getElementRect(h, id);
        if (r && r.width > 1 && r.height > 1) {
          boxes.push([
            r.left * this.dpr - pad,
            r.top * this.dpr - pad,
            r.right * this.dpr + pad,
            r.bottom * this.dpr + pad,
          ]);
        }
      }
    }
    this._hudBounds = boxes;
  }

  _isOverCachedHudBounds(x, y) {
    if (this._hudBoundsDirty) this._updateHudBounds();
    const boxes = this._hudBounds;
    if (!boxes || boxes.length === 0) return null; // unknown custom HUD doc -> fallback to WASM hit-test
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]) return true;
    }
    return false;
  }

  _clearTimerTick() {
    if (this._timerTimeout !== null) {
      clearTimeout(this._timerTimeout);
      this._timerTimeout = null;
    }
  }

  _scheduleTimerTick() {
    this._clearTimerTick();
    if (!this.ready || this._timerIntervalMs <= 0 || document.hidden) return;
    if (!(this.modalDocs.size > 0 || this.hudDocs.size > 0)) return;
    this._timerTimeout = setTimeout(() => {
      this._timerTimeout = null;
      this._markDirty(false, 0);
    }, this._timerIntervalMs);
  }

  setModalAnimationState({ timerHz = false, spinner = false } = {}) {
    this._continuousAnim = !!spinner;
    this._timerIntervalMs = timerHz ? 1000 : 0;
    if (this._timerIntervalMs > 0) this._scheduleTimerTick();
    else this._clearTimerTick();
    if (this._continuousAnim) this._markDirty(false, 120);
  }

  _markDirty(immediate, animMs) {
    this._needsRender = true;
    if (animMs && animMs > 0) {
      const until = performance.now() + animMs;
      if (until > this._animUntil) this._animUntil = until;
    }
    if (immediate) this._lastFrameAt = 0;
    this._startLoop();
  }

  _startLoop() {
    if (!this.ready || this._rafActive) return;
    if (!(this.modalDocs.size > 0 || this.hudDocs.size > 0) || document.hidden) return;
    this._rafActive = true;
    requestAnimationFrame(this._onFrame);
  }

  _onFrame(now) {
    this._rafActive = false;
    if (!this.ready) return;
    const hasDocs = this.modalDocs.size > 0 || this.hudDocs.size > 0;
    if (!hasDocs || document.hidden) {
      this._clearTimerTick();
      this._setCanvasVisible(false);
      return;
    }
    this._setCanvasVisible(true);
    const t = typeof now === 'number' ? now : performance.now();
    const animating = this._continuousAnim || t < this._animUntil;
    if (!this._needsRender && !animating) {
      if (this._timerIntervalMs > 0 && this._timerTimeout === null) {
        this._scheduleTimerTick();
      }
      return;
    }

    this._needsRender = false;
    this._lastFrameAt = t;
    try {
      this.mod._rml_update();
      this.gl.clearColor(0, 0, 0, 0);
      this.gl.clear(this.gl.COLOR_BUFFER_BIT);
      this.mod._rml_render();
      if (this._hudBoundsDirty && this.hudDocs.size > 0) {
        this._updateHudBounds();
        if (animating) this._hudBoundsDirty = true;
      }
    } catch (e) {
      if (!this._renderErr) { this._renderErr = true; console.warn('[RmlUi] frame error', e); }
    }

    if (this._needsRender || this._continuousAnim || performance.now() < this._animUntil) {
      this._startLoop();
    } else if (this._timerIntervalMs > 0 && this._timerTimeout === null) {
      this._scheduleTimerTick();
    }
  }

  _fetchCb(pathPtr, outBufPtr, outLenPtr) {
    try {
      const path = this.mod.UTF8ToString(pathPtr);
      if (path.length < 3) return 0;
      if (Array.isArray(this._skipTemplates) && this._skipTemplates.some((name) => path.endsWith(name))) {
        const base = path.split('/').pop() || 'Skipped';
        const tplName = base.replace(/.rml$/i, '');
        const empty = new TextEncoder().encode('<template name="' + tplName + '"></template>');
        const ptr = this.mod._rml_alloc(empty.length);
        this.mod.HEAPU8.set(empty, ptr);
        this.mod.HEAP32[outBufPtr >>> 2] = ptr;
        this.mod.HEAP32[outLenPtr >>> 2] = empty.length;
        return 1;
      }
      const vkey = path.replace(/^\/+/, '');
      const apiIdx = vkey.indexOf('api/');
      const vbuf = this.virtualFiles.get(vkey) ||
        this.virtualFiles.get(this._normalizeRmlPath(path)) ||
        this.virtualFiles.get('GameData/UI/' + this._normalizeRmlPath(path)) ||
        (apiIdx >= 0 ? this.virtualFiles.get(vkey.slice(apiIdx)) : null);
      if (vbuf && vbuf.length > 0) {
        const ptr = this.mod._rml_alloc(vbuf.length);
        this.mod.HEAPU8.set(vbuf, ptr);
        this.mod.HEAP32[outBufPtr >>> 2] = ptr;
        this.mod.HEAP32[outLenPtr >>> 2] = vbuf.length;
        return 1;
      }
      // Game UI resources are already inside the client's Emscripten VFS.
      // Reading them synchronously from memory avoids a blocking XHR per RML
      // template/RCSS/texture (WorldUI used to take ~4.5s over the tunnel).
      const cached = this._fetchCache.get(path);
      if (cached && cached.length > 0) {
        const ptr = this.mod._rml_alloc(cached.length);
        this.mod.HEAPU8.set(cached, ptr);
        this.mod.HEAP32[outBufPtr >>> 2] = ptr;
        this.mod.HEAP32[outLenPtr >>> 2] = cached.length;
        return 1;
      }
      const fsApi = (typeof window !== 'undefined' && (window.FS || (window.Module && window.Module.FS))) || null;
      if (fsApi && typeof fsApi.readFile === 'function') {
        const rel = path.startsWith('/') ? path : '/' + path;
        for (const tryPath of [rel, rel.replace(/^\/branding\/fonts\//, '/branding/')]) {
          try {
            let data = fsApi.readFile(tryPath);
            if (typeof data === 'string') {
              const enc = new TextEncoder().encode(data);
              data = enc;
            } else if (data && !(data instanceof Uint8Array)) {
              data = new Uint8Array(data);
            }
            if (data && data.length > 0) {
              const copy = new Uint8Array(data.length);
              copy.set(data);
              this._fetchCache.set(path, copy);
              const ptr = this.mod._rml_alloc(copy.length);
              this.mod.HEAPU8.set(copy, ptr);
              this.mod.HEAP32[outBufPtr >>> 2] = ptr;
              this.mod.HEAP32[outLenPtr >>> 2] = copy.length;
              return 1;
            }
          } catch (_fsErr) {}
        }
      }
      // RmlUi calls this synchronously from WASM. Templates/styles stay async,
      // but image decorators (item icons, sprites) must be available during the
      // same render pass; otherwise they settle as blank white boxes.
      if (this._failedPaths.has(path)) return 0;
      const isImage = /\.(?:png|jpe?g|webp|gif|bmp|rttex)(?:[?#]|$)/i.test(path);
      if (isImage) {
        try {
          const xhr = new XMLHttpRequest();
          xhr.open('GET', this._resolveUrl(path), false);
          xhr.overrideMimeType('text/plain; charset=x-user-defined');
          xhr.send(null);
          if (xhr.status === 200 || xhr.status === 0) {
            const text = xhr.responseText;
            const len = text.length;
            if (len > 0) {
              const ptr = this.mod._rml_alloc(len);
              const dst = new Uint8Array(this.mod.HEAPU8.buffer, ptr, len);
              for (let i = 0; i < len; i++) dst[i] = text.charCodeAt(i) & 0xff;
              try { const copy = new Uint8Array(len); copy.set(dst); this._fetchCache.set(path, copy); } catch (_cacheErr) {}
              this.mod.HEAP32[outBufPtr >>> 2] = ptr;
              this.mod.HEAP32[outLenPtr >>> 2] = len;
              return 1;
            }
          }
        } catch (_imgErr) {}
        this._failedPaths.add(path);
        return 0;
      }
      // Missing templates/styles are retried by the async mount loop.
      if (!this._failedPaths.has(path)) this._missingPaths.add(path);
      return 0;
    } catch (e) {
      return 0;
    }
  }

  async _fetchMissingResources(paths) {
    let loaded = 0;
    const queue = Array.from(new Set(paths)).filter((path) => !this._fetchCache.has(path));
    const worker = async () => {
      while (queue.length) {
        const path = queue.shift();
        try {
          const url = new URL(this._resolveUrl(path), window.location.href);
          if (url.origin !== window.location.origin) throw new Error('cross-origin resource');
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 8000);
          try {
            const res = await fetch(url.href, { signal: controller.signal });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const bytes = new Uint8Array(await res.arrayBuffer());
            if (!bytes.length) throw new Error('empty resource');
            this._fetchCache.set(path, bytes);
            this._failedPaths.delete(path);
            loaded++;
          } finally { clearTimeout(timer); }
        } catch (_) { this._failedPaths.add(path); }
      }
    };
    await Promise.all(Array.from({ length: Math.min(8, queue.length) }, worker));
    return loaded;
  }

  async _prepareRenderAssets(models) {
    // Textures are first requested by RmlUi during Render(), not loadDocument.
    // Prime the small shipped sprite set before showing the document so the
    // synchronous native callback never has to fetch them on the game thread.
    if (!this._spritePreload) {
      this._spritePreload = (async () => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        let metadata;
        try {
          const response = await fetch('/GameData/UI/rml-sprites.json', { signal: controller.signal });
          if (!response.ok) throw new Error('sprite manifest HTTP ' + response.status);
          metadata = await response.json();
        } finally { clearTimeout(timer); }
        const paths = Object.values(metadata.textures || {})
          .map((entry) => String(entry.url || '').replace(/^\/+/, ''))
          .filter((path) => path.startsWith('GameData/sprites/'));
        await this._fetchMissingResources(paths);
      })().catch((err) => { console.warn('[RmlUi] Sprite preload failed:', err); this._spritePreload = null; });
    }
    await this._spritePreload;
    const icons = new Set(['api/item-icon/14730.png', 'api/item-icon/15144.png', 'api/item-icon/16226.png', 'api/item-icon/3902.png']);
    const visit = (obj, depth) => {
      if (!obj || depth > 8 || icons.size >= 64) return;
      if (typeof obj === 'string') {
        const reItem = /itemidimage\s*\(\s*(\d+)\s*\)/gi;
        let m;
        while ((m = reItem.exec(obj)) !== null && icons.size < 64) {
          const id = parseInt(m[1], 10);
          if (id > 0 && id < 1000000) icons.add('api/item-icon/' + id + '.png');
        }
        const rePath = /\/?((?:api\/item-icon|branding\/modern-ui|GameData\/sprites)\/[\w./-]+\.png)/gi;
        while ((m = rePath.exec(obj)) !== null && icons.size < 64) {
          icons.add(m[1].replace(/^\/+/, ''));
        }
        return;
      }
      if (typeof obj !== 'object') return;
      for (const [key, value] of Object.entries(obj)) {
        if (/^(?:Icon|IconItemId|itemId|iconItemId|Id)$/i.test(key)) {
          const id = Number(value);
          if (Number.isInteger(id) && id > 0 && id < 1000000) icons.add('api/item-icon/' + id + '.png');
        }
        if (typeof value === 'string') visit(value, depth + 1);
        else if (value && typeof value === 'object') visit(value, depth + 1);
        if (icons.size >= 64) break;
      }
    };
    visit(models, 0);
    await this._fetchMissingResources([...icons]);
  }

  _resolveUrl(path) {
    if (!path) return path;
    if (/^https?:/.test(path)) return path;
    let rel = path.startsWith('/') ? path : '/' + path;
    if (rel.startsWith('/branding/fonts/')) {
      rel = '/branding/' + rel.slice('/branding/fonts/'.length);
    }
    return new URL(rel, window.location.href).href;
  }

  _utf8Len(s) {
    let l = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c < 0x80) l++;
      else if (c < 0x800) l += 2;
      else if (c >= 0xD800 && c <= 0xDBFF) { l += 4; i++; }
      else l += 3;
    }
    return l;
  }

  _allocCString(str) {
    const s = String(str ?? '');
    const len = this._utf8Len(s) + 1;
    const ptr = this.mod._rml_alloc(len);
    this.mod.stringToUTF8(s, ptr, len);
    return ptr;
  }

  _normalizeRmlPath(rmlUrl) {
    let p = String(rmlUrl || '').trim().replace(/^\/+/, '');
    if (p.startsWith('GameData/UI/')) p = p.slice('GameData/UI/'.length);
    return p;
  }

  setSoundMuted(muted) {
    this.soundMuted = !!muted;
    if (this.ready && this.mod._rml_set_sound_muted) {
      this.mod._rml_set_sound_muted(this.soundMuted ? 1 : 0);
    }
  }

  setDataModels(modelsObj, animMs = 80) {
    if (!this.ready || !modelsObj) return;
    const jsonPtr = this._allocCString(JSON.stringify(modelsObj));
    this.mod._rml_set_data_models_json(jsonPtr);
    this.mod._rml_free(jsonPtr);
    this._invalidateHudBounds();
    this._markDirty(false, animMs);
  }

  getDataModel(modelName) {
    if (!this.ready || !modelName) return {};
    const namePtr = this._allocCString(modelName);
    const outPtr = this.mod._rml_get_data_model_json(namePtr);
    this.mod._rml_free(namePtr);
    if (!outPtr) return {};
    try {
      return JSON.parse(this.mod.UTF8ToString(outPtr));
    } catch (_) {
      return {};
    }
  }

  loadDocument(rmlPath) {
    if (!this.ready) return 0;
    const norm = this._normalizeRmlPath(rmlPath);
    const pathPtr = this._allocCString(norm);
    const h = this.mod._rml_load_document(pathPtr);
    this.mod._rml_free(pathPtr);
    if (!h) {
      console.warn('[RmlUi] failed to load', norm);
      return 0;
    }
    this.docs.set(norm, h);
    return h;
  }

  loadDocumentFromMemory(rmlString) {
    if (!this.ready) return 0;
    const s = String(rmlString ?? '');
    const len = this._utf8Len(s);
    const ptr = this.mod._rml_alloc(len + 1);
    this.mod.stringToUTF8(s, ptr, len + 1);
    const h = this.mod._rml_load_document_from_memory(ptr, len);
    this.mod._rml_free(ptr);
    return h;
  }

  closeDocument(rmlPathOrHandle) {
    let h = rmlPathOrHandle;
    if (typeof rmlPathOrHandle === 'string') {
      const norm = this._normalizeRmlPath(rmlPathOrHandle);
      h = this.docs.get(norm);
      this.docs.delete(norm);
    } else {
      for (const [k, v] of this.docs.entries()) {
        if (v === h) this.docs.delete(k);
      }
    }
    if (h) {
      for (const [pk, pval] of this.docPool.entries()) {
        if (pval && pval.handle === h) this.docPool.delete(pk);
      }
      this.modalDocs.delete(h);
      this.hudDocs.delete(h);
      this.docHandlers.delete(h);
      if (this.mod._rml_hide_document) this.mod._rml_hide_document(h);
      this.mod._rml_close_document(h);
    }
    if (this.modalDocs.size === 0) this.setModalAnimationState({ timerHz: false, spinner: false });
    this._invalidateHudBounds();
    this._setCanvasVisible(this.modalDocs.size > 0 || this.hudDocs.size > 0);
    this._syncPointerEvents();
    this._markDirty(true, 100);
  }

  getElementRect(docHandle, elementId) {
    if (!this.ready || !docHandle || !elementId || !this.mod._rml_get_element_rect) return null;
    const idPtr = this._allocCString(elementId);
    const outPtr = this.mod._rml_alloc(16);
    const ok = this.mod._rml_get_element_rect(docHandle, idPtr, outPtr);
    let rect = null;
    if (ok) {
      const idx = outPtr >>> 2;
      const x = this.mod.HEAPF32[idx] / this.dpr;
      const y = this.mod.HEAPF32[idx + 1] / this.dpr;
      const w = this.mod.HEAPF32[idx + 2] / this.dpr;
      const h = this.mod.HEAPF32[idx + 3] / this.dpr;
      rect = { left: x, top: y, width: w, height: h, right: x + w, bottom: y + h };
    }
    this.mod._rml_free(outPtr);
    this.mod._rml_free(idPtr);
    return rect;
  }

  setElementClass(docHandle, elementId, cls, active) {
    if (!this.ready || !docHandle || !elementId || !cls || !this.mod._rml_set_element_class) return;
    const idPtr = this._allocCString(elementId);
    const clsPtr = this._allocCString(cls);
    this.mod._rml_set_element_class(docHandle, idPtr, clsPtr, active ? 1 : 0);
    this.mod._rml_free(clsPtr);
    this.mod._rml_free(idPtr);
    this._invalidateHudBounds();
    this._markDirty(false, 260);
  }

  setVirtualFile(path, uint8Array) {
    if (!path || !uint8Array || !uint8Array.length) return;
    const key = String(path).replace(/^\/+/, '');
    const bytes = uint8Array instanceof Uint8Array ? uint8Array : new Uint8Array(uint8Array);
    this.virtualFiles.set(key, bytes);
    if (this.ready && this.mod._rml_set_virtual_file) {
      const pathPtr = this._allocCString(key);
      const dataPtr = this.mod._rml_alloc(bytes.length);
      this.mod.HEAPU8.set(bytes, dataPtr);
      this.mod._rml_set_virtual_file(pathPtr, dataPtr, bytes.length);
      this.mod._rml_free(dataPtr);
      this.mod._rml_free(pathPtr);
      this._markDirty(false, 50);
    }
  }

  deleteVirtualFile(path) {
    if (!path) return;
    const key = String(path).replace(/^\/+/, '');
    this.virtualFiles.delete(key);
    if (this.ready && this.mod._rml_delete_virtual_file) {
      const pathPtr = this._allocCString(key);
      this.mod._rml_delete_virtual_file(pathPtr);
      this.mod._rml_free(pathPtr);
    }
  }

  setPortraitRgba(docHandle, elementId, vpath, rgbaBytes, width, height) {
    if (!this.ready || !docHandle || !elementId || !vpath || !rgbaBytes || width <= 0 || height <= 0) return;
    if (this.mod._rml_set_portrait_rgba) {
      const idPtr = this._allocCString(elementId);
      const pathPtr = this._allocCString(vpath);
      const bytes = rgbaBytes instanceof Uint8Array ? rgbaBytes : new Uint8Array(rgbaBytes);
      const pxPtr = this.mod._rml_alloc(bytes.length);
      this.mod.HEAPU8.set(bytes, pxPtr);
      this.mod._rml_set_portrait_rgba(docHandle, idPtr, pathPtr, pxPtr, width | 0, height | 0);
      this.mod._rml_free(pxPtr);
      this.mod._rml_free(pathPtr);
      this.mod._rml_free(idPtr);
      this._markDirty(false, 50);
    }
  }

  setElementAttr(docHandle, elementId, attrName, attrVal) {
    if (!this.ready || !docHandle || !elementId || !attrName || !this.mod._rml_set_element_attr) return;
    const idPtr = this._allocCString(elementId);
    const namePtr = this._allocCString(attrName);
    const valPtr = this._allocCString(attrVal == null ? '' : String(attrVal));
    this.mod._rml_set_element_attr(docHandle, idPtr, namePtr, valPtr);
    this.mod._rml_free(valPtr);
    this.mod._rml_free(namePtr);
    this.mod._rml_free(idPtr);
    this._invalidateHudBounds();
    this._markDirty(false, 120);
  }

  setElementRml(docHandle, elementId, rmlStr) {
    if (!this.ready || !docHandle || !elementId || !this.mod._rml_set_element_rml) return;
    const idPtr = this._allocCString(elementId);
    const rmlPtr = this._allocCString(rmlStr);
    this.mod._rml_set_element_rml(docHandle, idPtr, rmlPtr);
    this.mod._rml_free(rmlPtr);
    this.mod._rml_free(idPtr);
    this._invalidateHudBounds();
    this._markDirty(true, 160);
  }

  mountDocument(hostEl, rmlUrl, options = {}) {
    const job = this._mountQueue.then(() => this._mountDocument(hostEl, rmlUrl, options));
    this._mountQueue = job.catch(() => {});
    return job;
  }

  _applyHideElementIds(h, prevHidden, nextHiddenIds) {
    const nextSet = new Set(Array.isArray(nextHiddenIds) ? nextHiddenIds : []);
    if (prevHidden) {
      for (const oldId of prevHidden) {
        if (!nextSet.has(oldId)) {
          const idPtr = this._allocCString(oldId);
          const dispPtr = this._allocCString('block');
          this.mod._rml_set_element_display(h, idPtr, dispPtr);
          this.mod._rml_free(idPtr);
          this.mod._rml_free(dispPtr);
        }
      }
    }
    for (const id of nextSet) {
      const idPtr = this._allocCString(id);
      const dispPtr = this._allocCString('none');
      this.mod._rml_set_element_display(h, idPtr, dispPtr);
      this.mod._rml_free(idPtr);
      this.mod._rml_free(dispPtr);
    }
    return nextSet;
  }

  async _mountDocument(_hostEl, rmlUrl, options = {}) {
    await this.init();
    const models = options.models || {};
    const onEvent = options.onEvent || null;
    const isModal = options.modal !== false;
    const normPath = this._normalizeRmlPath(rmlUrl);
    const cacheKey = options.poolKey || (options.reuseCached ? normPath : '');
    await this._prepareRenderAssets(models);

    const skipTemplates = Array.isArray(options.skipTemplates) ? options.skipTemplates : [];
    let h = 0;
    let pooled = cacheKey ? this.docPool.get(cacheKey) : null;

    if (pooled && pooled.handle) {
      h = pooled.handle;
      this.setDataModels(models, 160);
      pooled.hiddenIds = this._applyHideElementIds(h, pooled.hiddenIds, options.hideElementIds);
    } else {
      // Discover missing files without ever blocking the browser on network I/O.
      // Each retry may expose another level of linked templates/stylesheets.
      for (let pass = 0; pass < 8; pass++) {
        this.setDataModels(models, 160);
        this._missingPaths.clear();
        const prevSkip = this._skipTemplates;
        this._skipTemplates = skipTemplates;
        try { h = this.loadDocument(rmlUrl); }
        finally { this._skipTemplates = prevSkip; }
        const missing = Array.from(this._missingPaths);
        if (!missing.length) break;
        const loaded = await this._fetchMissingResources(missing);
        if (!loaded) break;
        if (pass === 7) break;
        if (h) this.closeDocument(h);
        h = 0;
      }
      if (!h) throw new Error('Native RmlUi failed to load: ' + rmlUrl);
      const hiddenIds = this._applyHideElementIds(h, null, options.hideElementIds);
      if (cacheKey) {
        pooled = { handle: h, normPath, hiddenIds };
        this.docPool.set(cacheKey, pooled);
      }
    }

    if (Array.isArray(options.removeBodyClasses)) {
      for (const cls of options.removeBodyClasses) {
        this.setElementClass(h, '@body', cls, false);
      }
    }

    const entry = {
      models,
      onEvent,
      isModal,
      visible: !options.initiallyHidden,
      cacheKey,
      hasFormInputs: options.hasFormInputs !== false,
    };
    this.docHandlers.set(h, entry);
    if (entry.visible) {
      this.mod._rml_show_document(h);
      if (isModal) this.modalDocs.add(h);
      else this.hudDocs.add(h);
    } else {
      this.modalDocs.delete(h);
      this.hudDocs.delete(h);
      this.mod._rml_hide_document(h);
    }
    this._invalidateHudBounds();
    this._setCanvasVisible(this.modalDocs.size > 0 || this.hudDocs.size > 0);
    this._syncPointerEvents();
    this._markDirty(true, entry.visible ? 180 : 0);

    const self = this;
    return {
      handle: h,
      isNative: true,
      bodyEl: null,
      refresh(modelName, animMs) {
        if (typeof modelName === 'string' && entry.models && Object.prototype.hasOwnProperty.call(entry.models, modelName)) {
          self.setDataModels({ [modelName]: entry.models[modelName] }, animMs);
        } else {
          self.setDataModels(entry.models, typeof modelName === 'number' ? modelName : animMs);
        }
      },
      getElementRect(id) {
        return self.getElementRect(h, id);
      },
      setElementClass(id, cls, active) {
        self.setElementClass(h, id, cls, active);
      },
      setElementRml(id, rml) {
        self.setElementRml(h, id, rml);
      },
      setElementAttr(id, attrName, attrVal) {
        self.setElementAttr(h, id, attrName, attrVal);
      },
      setVirtualFile(path, bytes) {
        self.setVirtualFile(path, bytes);
      },
      deleteVirtualFile(path) {
        self.deleteVirtualFile(path);
      },
      setPortraitRgba(id, vpath, rgbaBytes, width, height) {
        self.setPortraitRgba(h, id, vpath, rgbaBytes, width, height);
      },
      getModel(name) {
        return self.getDataModel(name);
      },
      setVisible(flag) {
        entry.visible = !!flag;
        if (entry.visible) {
          self.mod._rml_show_document(h);
          if (entry.isModal) self.modalDocs.add(h); else self.hudDocs.add(h);
          self._invalidateHudBounds();
          self._markDirty(true, 180);
        } else {
          self.mod._rml_hide_document(h);
          if (entry.isModal) self.modalDocs.delete(h); else self.hudDocs.delete(h);
          self._invalidateHudBounds();
        }
        self._setCanvasVisible(self.modalDocs.size > 0 || self.hudDocs.size > 0);
        self._syncPointerEvents();
      },
      destroy() {
        if (cacheKey) {
          if (self.docHandlers.get(h) !== entry) return;
          entry.visible = false;
          entry.onEvent = null;
          self.modalDocs.delete(h);
          self.hudDocs.delete(h);
          self.docHandlers.delete(h);
          self.mod._rml_hide_document(h);
          if (self.modalDocs.size === 0) self.setModalAnimationState({ timerHz: false, spinner: false });
          self._invalidateHudBounds();
          self._setCanvasVisible(self.modalDocs.size > 0 || self.hudDocs.size > 0);
          self._syncPointerEvents();
          return;
        }
        self.closeDocument(h);
      },
    };
  }

  _onNativeUiEvent(docHandle, actionPtr, attrsJsonPtr) {
    const action = this.mod.UTF8ToString(actionPtr);
    let attrs = {};
    try {
      attrs = JSON.parse(this.mod.UTF8ToString(attrsJsonPtr) || '{}');
    } catch (_) {}

    const entry = this.docHandlers.get(docHandle);
    if (!entry) return;

    // Pull latest two-way bound form values (e.g. <input>, <radio>) back into JS models
    // only for documents that actually contain two-way bound form inputs.
    if (entry.models && entry.hasFormInputs) {
      for (const modelName of Object.keys(entry.models)) {
        const updated = this.getDataModel(modelName);
        if (updated && typeof updated === 'object') {
          Object.assign(entry.models[modelName], updated);
        }
      }
    }

    if (typeof entry.onEvent === 'function') {
      const arg = Array.isArray(attrs.args)
        ? (attrs.args.length > 1 ? attrs.args[1] : attrs.args[0])
        : undefined;
      entry.onEvent(action, {
        element: {
          getAttribute: (k) => (Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null),
        },
        arg,
        attrs,
        models: entry.models,
      });
    }
    this._invalidateHudBounds();
    this._markDirty(true, 180);
  }

  _syncPointerEvents() {
    if (!this.canvas) return;
    const hasModal = this.modalDocs.size > 0;
    this.canvas.style.pointerEvents = hasModal ? 'auto' : 'none';
    const ex = this.clientWasmExports ||
      (window.NativeChatHeads && window.NativeChatHeads.wasmExports && window.NativeChatHeads.wasmExports()) ||
      window.__RML_WASM_EXPORTS;
    if (ex && typeof ex.rmlSetModalOpen === 'function') {
      try { ex.rmlSetModalOpen(hasModal ? 1 : 0); } catch (_) {}
    }
  }

  _eventPos(ev) {
    const x = Math.floor(ev.clientX * this.dpr);
    const y = Math.floor(ev.clientY * this.dpr);
    return [x, y];
  }

  _onMouseMove(ev) {
    if (!this.ready || this.modalDocs.size === 0) return;
    const [x, y] = this._eventPos(ev);
    this.mod._rml_mouse_move(x, y, domModifiersToRml(ev));
    this._markDirty(false, 110);
  }
  _onMouseDown(ev) {
    if (!this.ready || this.modalDocs.size === 0) return;
    const [x, y] = this._eventPos(ev);
    const mod = domModifiersToRml(ev);
    this.mod._rml_mouse_move(x, y, mod);
    const btn = ev.button === 2 ? 2 : ev.button === 1 ? 1 : 0;
    this.mod._rml_mouse_button_down(btn, mod);
    this._markDirty(true, 180);
  }
  _onMouseUp(ev) {
    if (!this.ready) return;
    if (this.modalDocs.size === 0 && !this._hudCapturedMouse) return;
    this._hudCapturedMouse = false;
    const btn = ev.button === 2 ? 2 : ev.button === 1 ? 1 : 0;
    this.mod._rml_mouse_button_up(btn, domModifiersToRml(ev));
    this._markDirty(false, 180);
  }
  _onWheel(ev) {
    if (!this.ready || this.modalDocs.size === 0) return;
    ev.preventDefault();
    this.mod._rml_mouse_wheel(ev.deltaY / 40.0, domModifiersToRml(ev));
    this._markDirty(true, 220);
  }
  _onKeyDown(ev) {
    if (!this.ready || this.modalDocs.size === 0) return;
    const ki = domKeyToRmlKey(ev);
    const mod = domModifiersToRml(ev);
    if (ki) this.mod._rml_key_down(ki, mod);
    if (ev.key && ev.key.length === 1 && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      const ptr = this._allocCString(ev.key);
      this.mod._rml_text_input(ptr);
      this.mod._rml_free(ptr);
    }
    if (ev.key !== 'Escape') {
      ev.stopPropagation();
    }
    this._markDirty(true, 120);
  }
  _onKeyUp(ev) {
    if (!this.ready || this.modalDocs.size === 0) return;
    const ki = domKeyToRmlKey(ev);
    if (ki) this.mod._rml_key_up(ki, domModifiersToRml(ev));
    if (ev.key !== 'Escape') ev.stopPropagation();
    this._markDirty(false, 80);
  }

  _touchPoint(ev) {
    const t = (ev.touches && ev.touches[0]) || (ev.changedTouches && ev.changedTouches[0]);
    if (!t) return null;
    return this._eventPos(t);
  }

  _onTouchStart(ev) {
    if (!this.ready || !ev.touches || ev.touches.length !== 1) return;
    const p = this._touchPoint(ev);
    if (!p) return;
    const [x, y] = p;
    const overModal = this.modalDocs.size > 0;
    if (!overModal && (this.hudDocs.size === 0 || this._isOverCachedHudBounds(x, y) === false || !this.mod._rml_is_point_over_ui(x, y))) return;
    this._hudCapturedTouch = true;
    this._touchLastY = y;
    this._touchMoved = false;
    ev.preventDefault();
    ev.stopPropagation();
    this.mod._rml_mouse_move(x, y, 0);
    this.mod._rml_mouse_button_down(0, 0);
    this._markDirty(true, 180);
  }

  _onTouchMove(ev) {
    if (!this.ready || !this._hudCapturedTouch || !ev.touches || ev.touches.length !== 1) return;
    const p = this._touchPoint(ev);
    if (!p) return;
    const [x, y] = p;
    ev.preventDefault();
    ev.stopPropagation();
    this.mod._rml_mouse_move(x, y, 0);
    const dy = y - (this._touchLastY || y);
    if (Math.abs(dy) > 0) {
      if (Math.abs(dy) > 8) this._touchMoved = true;
      // Finger drags up -> content scrolls down, matching a mouse wheel.
      this.mod._rml_mouse_wheel(-dy / 36.0, 0);
      this._touchLastY = y;
    }
    this._markDirty(true, 220);
  }

  _onTouchEnd(ev) {
    if (!this.ready || !this._hudCapturedTouch) return;
    ev.preventDefault();
    ev.stopPropagation();
    this._hudCapturedTouch = false;
    this._touchLastY = 0;
    this.mod._rml_mouse_button_up(0, 0);
    this._markDirty(false, 180);
  }

  _onWindowMouseMove(ev) {
    if (!this.ready || this.modalDocs.size > 0 || this.hudDocs.size === 0) return;
    const [x, y] = this._eventPos(ev);
    const inBounds = this._isOverCachedHudBounds(x, y);
    if (inBounds === false && !this._wasOverHud) return;
    this.mod._rml_mouse_move(x, y, domModifiersToRml(ev));
    const overHud = inBounds === false ? 0 : this.mod._rml_is_point_over_ui(x, y);
    if (overHud || this._wasOverHud) this._markDirty(false, 110);
    this._wasOverHud = overHud;
  }
  _onWindowMouseDown(ev) {
    if (!this.ready || this.modalDocs.size > 0 || this.hudDocs.size === 0) return;
    const [x, y] = this._eventPos(ev);
    if (this._isOverCachedHudBounds(x, y) === false) return;
    if (this.mod._rml_is_point_over_ui(x, y)) {
      this._hudCapturedMouse = true;
      ev.stopPropagation();
      ev.preventDefault();
      const btn = ev.button === 2 ? 2 : ev.button === 1 ? 1 : 0;
      this.mod._rml_mouse_button_down(btn, domModifiersToRml(ev));
      this._markDirty(true, 180);
    }
  }
  _onWindowMouseUp(ev) {
    if (!this.ready || this.modalDocs.size > 0 || !this._hudCapturedMouse) return;
    ev.stopPropagation();
    ev.preventDefault();
    this._hudCapturedMouse = false;
    const btn = ev.button === 2 ? 2 : ev.button === 1 ? 1 : 0;
    this.mod._rml_mouse_button_up(btn, domModifiersToRml(ev));
    this._markDirty(false, 180);
  }
  _onWindowWheel(ev) {
    if (!this.ready || this.modalDocs.size > 0 || this.hudDocs.size === 0) return;
    const [x, y] = this._eventPos(ev);
    if (this._isOverCachedHudBounds(x, y) === false) return;
    if (this.mod._rml_is_point_over_ui(x, y)) {
      ev.stopPropagation();
      ev.preventDefault();
      const mod = domModifiersToRml(ev);
      this.mod._rml_mouse_move(x, y, mod);
      this.mod._rml_mouse_wheel(ev.deltaY / 40.0, mod);
      this._markDirty(true, 220);
    }
  }
}

export const rmluiNative = new RmlUiNative();
if (typeof window !== 'undefined') {
  window.__rmluiNative = rmluiNative;
}
