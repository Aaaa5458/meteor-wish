/* ============================================================
   流星寄语 · 元旦快乐 — app.js（纯原生 canvas + rAF，无框架）
   单一时钟驱动，单位：秒。调试钩子 window.__meteor。
   ============================================================ */
(function () {
  "use strict";

  /* ---------------- 固定文案（参考视频唯一一套，逐字，不得改动） ---------------- */
  var TITLE_TEXT = "我向流星许愿，";
  var FINALE_TEXT = "元旦快乐！";

  var FIXED_LINES = [
    "愿你眼里常有星河，心中永有热爱，",
    "愿所有奔赴都有回响，",
    "所有等待都不被辜负。",
    "愿前路璀璨，万事顺意，",
    "岁岁皆有星光相伴。"
  ];
  var LINE_START = [10.6, 13.8, 16.6, 19.4, 22.2];
  var LINE_END   = [13.8, 16.6, 19.4, 22.2, 24.8];

  /* ---------------- 祝福星海共享后端（GET/PUT，不使用 localStorage） ---------------- */
  var APP_VERSION = "v4.4";
  var WISH_API_URL = "https://api.restful-api.dev/objects/ff808181a2289a8e01a2bb4796e42d18";
  var WISH_MAX = 300;
  var NAME_MAX = 12;
  var MSG_MAX = 50;
  var WISH_READ_TIMEOUT_MS = 15000;
  var WISH_WRITE_TIMEOUT_MS = 20000;
  var WISH_RETRY_DELAYS = [800, 1600, 3000, 6500];

  /* ---------------- 时间轴节点（秒） ---------------- */
  var T = {
    portalStart: 0,
    portalDriftEnd: 3.3,
    portalExpandEnd: 5.3,
    titleStart: 7.8,
    titleEnd: 9.9,
    titleMoveStart: 10.0,
    titleMoveEnd: 10.4,
    burstStart: 24.8,
    burstEnd: 25.4,
    finaleStart: 25.5,
    finaleEnd: 27.2,
    controlsShow: 27.4,
    replayShow: 30.0,
    wishShow: 30.0
  };

  /* ---------------- DOM ---------------- */
  var bg = document.getElementById("bg");
  var portal = document.getElementById("portal");
  var portalInner = document.getElementById("portal-inner");
  var ringCanvas = document.getElementById("portal-ring");
  var stage = document.getElementById("stage");
  var titleEl = document.getElementById("title");
  var linesEl = document.getElementById("lines");
  var finaleEl = document.getElementById("finale");
  var controls = document.getElementById("controls");
  var btnAudio = document.getElementById("btn-audio");
  var btnReplay = document.getElementById("btn-replay");

  var wishDock = document.getElementById("wish-dock");
  var wishCount = document.getElementById("wish-count");
  var wishRetry = document.getElementById("wish-retry");
  var wishRetryLabel = document.getElementById("wish-retry-label");
  var btnWishEntry = document.getElementById("btn-wish-entry");
  var wishLayer = document.getElementById("wish-layer");
  var wishDialog = document.getElementById("wish-dialog");
  var wishName = document.getElementById("wish-name");
  var wishMessage = document.getElementById("wish-message");
  var nameCount = document.getElementById("name-count");
  var msgCount = document.getElementById("msg-count");
  var wishError = document.getElementById("wish-error");
  var wishSubmit = document.getElementById("wish-submit");
  var wishCancel = document.getElementById("wish-cancel");
  var wishClose = document.getElementById("wish-close");
  var wishFormView = document.getElementById("wish-form-view");
  var wishSuccessView = document.getElementById("wish-success-view");
  var wishSuccessCount = document.getElementById("wish-success-count");
  var wishAgain = document.getElementById("wish-again");
  var wishCloseCard = document.getElementById("wish-close-card");
  var wishCard = document.getElementById("wish-card");
  var wishCardName = document.getElementById("wish-card-name");
  var wishCardMessage = document.getElementById("wish-card-message");
  var wishCardDate = document.getElementById("wish-card-date");
  var wishCardClose = document.getElementById("wish-card-close");
  var wishToast = document.getElementById("wish-toast");

  var ringCtx = ringCanvas.getContext("2d");
  var ctx = stage.getContext("2d");

  /* ---------------- 状态 ---------------- */
  var W = 0, H = 0, DPR = 1, u = 1, isPortrait = false;
  var state = { t: 0, playing: true, finished: false, template: "video" };
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var rafId = 0;
  var lastTs = 0;
  var wishState = {
    wishes: [], loaded: false, error: null, refreshing: false, retryStep: 0, retryTimer: null,
    lastLoadedAt: 0, pending: null, submitting: false, dialogOpen: false, cardOpen: false,
    recent: [], active: [], batchCursor: 0, timers: { rise: [], hold: null, fade: null, next: null }, started: false
  };
  var WISH_HOLD_MS = 10000;
  var WISH_FADE_MS = 580;
  var WISH_NEXT_GAP_MS = 350;
  var WISH_STAGGER_MS = 350;
  var WISH_RISE_MS = 1500;

  function activeLines() {
    return FIXED_LINES;
  }

  /* ---------------- 工具 ---------------- */
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function lerp(a, b, p) { return a + (b - a) * p; }
  function easeInOutCubic(x) {
    x = clamp01(x);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }
  function easeOutCubic(x) { x = clamp01(x); return 1 - Math.pow(1 - x, 3); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  /* ---------------- 布局 / 缩放 ---------------- */
  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    isPortrait = W < 1024 && W < H;
    u = isPortrait ? Math.max(W / 390, Math.min(W / 1280, H / 720))
                 : Math.min(W / 1280, H / 720);
    document.documentElement.style.setProperty("--u", u.toFixed(4) + "px");

    [stage, ringCanvas].forEach(function (c) {
      c.width = Math.round(W * DPR);
      c.height = Math.round(H * DPR);
      c.style.width = W + "px";
      c.style.height = H + "px";
    });
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ringCtx.setTransform(DPR, 0, 0, DPR, 0, 0);

    layoutCopy();
    buildFinaleTargets();
    if (wishLayer) relayoutWishStrips();
  }

  function layoutCopy() {
    // 标题位置由时间轴驱动；此处仅刷新小字容器与结尾位置的静态基准
    linesEl.style.left = (48 * u) + "px";
    linesEl.style.top = (40 * u + 68 * u * 1.25) + "px";
    finaleEl.style.right = (70 * u) + "px";
    finaleEl.style.bottom = (0.18 * H) + "px";
  }

  /* ---------------- 文字构建 ---------------- */
  function renderLines() {
    linesEl.innerHTML = "";
    activeLines().forEach(function (text, i) {
      var li = document.createElement("li");
      li.textContent = text;
      li.dataset.index = i;
      linesEl.appendChild(li);
    });
  }

  /* ---------------- 背景图片预载（失败静默兜底） ---------------- */
  var bgLoaded = false;
  var bgImg = null;
  function preloadBackground() {
    var portrait = W < 1024 && W < H;
    var url = portrait ? "assets/bg-mobile.webp" : "assets/bg-desktop.webp";
    var img = new Image();
    bgImg = img;
    img.onload = function () { bgLoaded = true; bg.classList.add("ready"); };
    img.onerror = function () { bg.classList.add("ready"); };
    img.src = url;
  }

  // 视口 cover 缩放尺寸（与 #bg 的 CSS cover 渲染一致）
  function portalCoverSize() {
    var iw, ih;
    if (bgImg && bgImg.naturalWidth) { iw = bgImg.naturalWidth; ih = bgImg.naturalHeight; }
    else if (isPortrait) { iw = 9; ih = 16; }
    else { iw = 16; ih = 9; }
    var s = Math.max(W / iw, H / ih);
    return { w: s * iw, h: s * ih };
  }

  /* ============================================================
     流星雨（远 / 中 / 近三层深度；尾迹与辉光用预渲染 sprite，
     避免每帧为上百颗流星创建 Linear/RadialGradient）
     ============================================================ */
  var METEOR_ANGLE = 22 * Math.PI / 180; // 统一左上 → 右下斜向（单颗 ±3° 抖动）

  var PALETTE = {
    cool:   { tail: "196,220,255", head: "#ffffff", glow: "#cfe2ff" },
    warm:   { tail: "255,214,158", head: "#fff4e0", glow: "#ffd9a0" },
    violet: { tail: "214,196,255", head: "#f1eaff", glow: "#d6c8ff" }
  };
  var tailSprites = {}, headSprites = {};

  // 尾迹柔光层：左=尾端透明，右=头端最亮；垂直方向中间亮、上下渐隐
  function makeTailGlow(rgb) {
    var c = document.createElement("canvas");
    c.width = 256; c.height = 32;
    var g = c.getContext("2d");
    var hg = g.createLinearGradient(0, 0, 256, 0);
    hg.addColorStop(0, "rgba(" + rgb + ",0)");
    hg.addColorStop(0.7, "rgba(" + rgb + ",0.26)");
    hg.addColorStop(1, "rgba(" + rgb + ",0.5)");
    g.fillStyle = hg;
    g.fillRect(0, 0, 256, 32);
    var vg = g.createLinearGradient(0, 0, 0, 32);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(0.5, "rgba(0,0,0,1)");
    vg.addColorStop(1, "rgba(0,0,0,0)");
    g.globalCompositeOperation = "destination-in";
    g.fillStyle = vg;
    g.fillRect(0, 0, 256, 32);
    g.globalCompositeOperation = "source-over";
    return c;
  }
  // 尾迹细亮芯：窄幅、头端近白
  function makeTailCore(rgb) {
    var c = document.createElement("canvas");
    c.width = 256; c.height = 8;
    var g = c.getContext("2d");
    var hg = g.createLinearGradient(0, 0, 256, 0);
    hg.addColorStop(0, "rgba(" + rgb + ",0)");
    hg.addColorStop(0.75, "rgba(" + rgb + ",0.7)");
    hg.addColorStop(1, "rgba(255,255,255,0.95)");
    g.fillStyle = hg;
    g.fillRect(0, 2, 256, 4);
    return c;
  }
  function makeHeadSprite(glow) {
    var c = document.createElement("canvas");
    c.width = 64; c.height = 64;
    var g = c.getContext("2d");
    var rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, "rgba(255,255,255,1)");
    rg.addColorStop(0.12, "rgba(255,255,255,0.7)");
    rg.addColorStop(0.45, glow);
    rg.addColorStop(1, "rgba(180,210,255,0)");
    g.fillStyle = rg;
    g.fillRect(0, 0, 64, 64);
    return c;
  }
  function initSprites() {
    Object.keys(PALETTE).forEach(function (k) {
      tailSprites[k] = { glow: makeTailGlow(PALETTE[k].tail), core: makeTailCore(PALETTE[k].tail) };
      headSprites[k] = makeHeadSprite(PALETTE[k].glow);
    });
  }

  var meteors = [];
  var spawnAcc = 0;
  var brightSchedule = [4.0, 7.0, 10.4, 13.4, 16.2, 18.5];
  var brightFired = {};

  function paletteKey() {
    var r = Math.random();
    if (r < 0.12) return "warm";
    if (r < 0.18) return "violet";
    return "cool";
  }

  function spawnMeteor(bright, layer) {
    if (layer == null) {
      var r0 = Math.random();
      layer = r0 < 0.55 ? 0 : r0 < 0.85 ? 1 : 2;
    }
    var key = bright ? "cool" : paletteKey();
    var speed, tail, width, alpha;
    if (layer === 0) { // 远层：多、细、长尾、较快、暗
      speed = rand(390, 540); tail = rand(100, 260); width = rand(0.6, 1.0); alpha = rand(0.32, 0.5);
    } else if (layer === 1) { // 中层
      speed = rand(450, 640); tail = rand(130, 280); width = rand(1.0, 1.6); alpha = rand(0.5, 0.78);
    } else { // 近层：少、细锐、长尾、亮
      speed = rand(500, 780); tail = rand(180, 420); width = rand(1.8, 2.8); alpha = rand(0.85, 1);
    }
    if (bright) {
      layer = 2; speed = rand(700, 1000); tail = rand(280, 460); width = rand(2.0, 2.8); alpha = 1;
    }
    var ang = METEOR_ANGLE + rand(-3, 3) * Math.PI / 180;
    // 72% 从顶边入屏，其余从左边入屏；出生即在屏内或 0.1s 内入屏，避免屏外堆积
    var x, y;
    if (Math.random() < 0.72) { x = rand(-W * 0.05, W * 0.98); y = rand(-40, H * 0.06); }
    else { x = rand(-40, W * 0.05); y = rand(0, H * 0.7); }
    meteors.push({
      x: x, y: y, ang: ang, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
      layer: layer, tail: tail, width: width, alpha: alpha, key: key,
      age: 0, bright: !!bright
    });
  }

  function meteorVisible(m) {
    var dx = Math.cos(m.ang), dy = Math.sin(m.ang);
    var tx = m.x - dx * m.tail, ty = m.y - dy * m.tail;
    var pad = m.width + 2;
    var minX = Math.min(m.x, tx) - pad, maxX = Math.max(m.x, tx) + pad;
    var minY = Math.min(m.y, ty) - pad, maxY = Math.max(m.y, ty) + pad;
    return maxX >= 0 && minX <= W && maxY >= 0 && minY <= H;
  }

  function updateMeteors(dt) {
    var t = state.t;
    var portalPhase = t < T.portalExpandEnd;
    // 桌面 45–80/s；手机以可见同屏 ≥80 优先，速率按窄屏在屏寿命放宽；光窗阶段减半
    var rate = isPortrait ? (portalPhase ? 26 : 100) : (portalPhase ? 26 : 78);
    spawnAcc += dt * rate;
    while (spawnAcc >= 1) { spawnAcc -= 1; spawnMeteor(false); }

    brightSchedule.forEach(function (bt) {
      if (!brightFired[bt] && t >= bt) { brightFired[bt] = true; spawnMeteor(true); }
    });
    if (!state.finished && t > T.portalExpandEnd &&
        Math.floor(t / 3.5) !== Math.floor((t - dt) / 3.5)) spawnMeteor(true);

    var cap = isPortrait ? 140 : 240;
    for (var i = meteors.length - 1; i >= 0; i--) {
      var m = meteors[i];
      m.x += m.vx * dt; m.y += m.vy * dt; m.age += dt;
      if (m.x > W + m.tail || m.y > H + m.tail || m.x < -m.tail * 2 || m.y < -m.tail * 2) {
        meteors[i] = meteors[meteors.length - 1]; // swap-pop，O(1) 删除
        meteors.pop();
      }
    }
    if (meteors.length > cap) meteors.splice(0, meteors.length - cap);
  }

  function drawMeteors() {
    ctx.globalCompositeOperation = "lighter";
    for (var i = 0; i < meteors.length; i++) {
      var m = meteors[i];
      var fadeIn = clamp01(m.age / 0.15);
      var a = m.alpha * fadeIn;
      if (a <= 0.02) continue;
      var img = tailSprites[m.key];
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.ang);
      ctx.globalAlpha = a;
      var th = m.width * 1.7;
      ctx.drawImage(img.glow, -m.tail, -th / 2, m.tail, th);
      var cw = Math.max(1, m.width * 0.9);
      ctx.drawImage(img.core, -m.tail, -cw / 2, m.tail, cw);
      ctx.restore();
      // 头部：小半径柔光晕 + 锐利亮核（不是散焦圆球）
      var glow = headSprites[m.key];
      var gr = m.width * (m.layer === 2 ? 2.2 : 1.8);
      ctx.globalAlpha = a * 0.7;
      ctx.drawImage(glow, m.x - gr, m.y - gr, gr * 2, gr * 2);
      ctx.globalAlpha = a;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(m.x, m.y, Math.max(0.7, m.width * 0.42), 0, Math.PI * 2);
      ctx.fill();
      if (m.bright) drawStarCross(m.x, m.y, gr * 1.4, PALETTE[m.key].head);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  function drawStarCross(x, y, r, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.globalAlpha *= 0.8;
    ctx.beginPath();
    ctx.moveTo(x - r, y); ctx.lineTo(x + r, y);
    ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
    ctx.stroke();
    ctx.restore();
  }

  /* ---------------- 背景闪烁星点（分层大小 / 相位 / 频率 + 缓慢视差漂移） ---------------- */
  var twinkles = [];
  function initTwinkles() {
    twinkles = [];
    var n = isPortrait ? 90 : 130;
    for (var i = 0; i < n; i++) {
      twinkles.push({
        x: rand(0, W), y: rand(0, H), r: rand(0.6, 1.8),
        ph: rand(0, Math.PI * 2), sp: rand(0.6, 1.8),
        vx: rand(-3, 3), vy: rand(-2, 2), warm: Math.random() < 0.12
      });
    }
  }
  function drawTwinkles(dt) {
    ctx.globalCompositeOperation = "lighter";
    for (var i = 0; i < twinkles.length; i++) {
      var s = twinkles[i];
      s.ph += s.sp * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.x < 0) s.x += W; else if (s.x > W) s.x -= W;
      if (s.y < 0) s.y += H; else if (s.y > H) s.y -= H;
      var a = 0.2 + 0.5 * (0.5 + 0.5 * Math.sin(s.ph));
      var spr = s.warm ? headSprites.warm : headSprites.cool;
      var gr = s.r * 3;
      ctx.globalAlpha = a;
      ctx.drawImage(spr, s.x - gr, s.y - gr, gr * 2, gr * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  /* ============================================================
     光窗
     ============================================================ */
  function portalGeometry(t) {
    var cx = W / 2, cy = H / 2;
    // 直径 = min(0.60×H, 0.80×W)：竖屏手机完整悬于黑底、左右留黑边
    var baseR = Math.min(0.30 * H, 0.40 * W);
    var r;
    if (t <= T.portalDriftEnd) {
      r = baseR;
      // 参考：0s 居中，3s 略偏右再回中扩张
      cx += 0.05 * W * Math.sin((2 * Math.PI * t) / 3.3);
    } else {
      var p = easeInOutCubic((t - T.portalDriftEnd) / (T.portalExpandEnd - T.portalDriftEnd));
      var maxR = Math.hypot(W, H) / 2;
      r = lerp(baseR, maxR, p);
    }
    return { cx: cx, cy: cy, r: r };
  }

  function drawPortal(t) {
    if (t > T.portalExpandEnd + 0.2) {
      portal.style.opacity = 0;
      ringCtx.clearRect(0, 0, W, H);
      return;
    }
    var portalFade = t > T.portalExpandEnd ? clamp01(1 - (t - T.portalExpandEnd) / 0.2) : 1;
    portal.style.opacity = portalFade.toFixed(3);
    var g = portalGeometry(t);
    var expandP = t <= T.portalDriftEnd ? 0 : easeInOutCubic((t - T.portalDriftEnd) / 2.0);
    var innerScale = lerp(2.2, 1.0, expandP);

    portalInner.style.width = (2 * g.r) + "px";
    portalInner.style.height = (2 * g.r) + "px";
    portalInner.style.left = (g.cx - g.r) + "px";
    portalInner.style.top = (g.cy - g.r) + "px";
    // 像素级 cover 覆盖：scale=1 时与 #bg 的 cover 渲染完全一致；漂移与旋转在扩张结束归零
    var cover = portalCoverSize();
    portalInner.style.backgroundSize =
      (cover.w * innerScale).toFixed(2) + "px " + (cover.h * innerScale).toFixed(2) + "px";
    var panK = 1 - expandP;
    var panX = 12 * Math.sin(t * 0.15) * panK;
    var panY = 10 * Math.cos(t * 0.12) * panK;
    portalInner.style.backgroundPosition =
      "calc(50% + " + panX.toFixed(2) + "px) calc(50% + " + panY.toFixed(2) + "px)";
    var rot = (1 - expandP) * t * 2.0;
    portalInner.style.transform = "rotate(" + rot.toFixed(3) + "deg)";

    // 环与刻度
    ringCtx.clearRect(0, 0, W, H);
    var ringAlpha = (t <= T.portalDriftEnd ? 1 : Math.max(0, 1 - expandP)) * portalFade;

    ringCtx.save();
    ringCtx.globalAlpha = ringAlpha;
    ringCtx.translate(g.cx, g.cy);
    // 多层细环
    var rings = [1.0, 0.965, 0.925, 0.885];
    rings.forEach(function (rr, idx) {
      ringCtx.beginPath();
      ringCtx.strokeStyle = idx === 0 ? "rgba(200,222,255,0.55)" : "rgba(170,200,255,0.28)";
      ringCtx.lineWidth = idx === 0 ? 1.4 : 0.8;
      ringCtx.arc(0, 0, g.r * rr, 0, Math.PI * 2);
      ringCtx.stroke();
    });
    // 48–72 根刻度线
    var ticks = 60;
    for (var i = 0; i < ticks; i++) {
      var a = (i / ticks) * Math.PI * 2;
      var long = i % 5 === 0;
      var r1 = g.r * (long ? 0.885 : 0.915);
      var r2 = g.r * 0.965;
      ringCtx.beginPath();
      ringCtx.strokeStyle = long ? "rgba(210,230,255,0.5)" : "rgba(180,205,255,0.25)";
      ringCtx.lineWidth = long ? 1.1 : 0.7;
      ringCtx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ringCtx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
      ringCtx.stroke();
    }
    // 向外扩散的柔和蓝色光晕环（圆形，无方形硬边）
    var haloR = g.r * (1.18 + 0.12 * expandP);
    var halo = ringCtx.createRadialGradient(0, 0, g.r * 0.95, 0, 0, haloR);
    halo.addColorStop(0, "rgba(120,170,255,0)");
    halo.addColorStop(0.7, "rgba(120,170,255," + (0.10 + 0.12 * expandP).toFixed(3) + ")");
    halo.addColorStop(1, "rgba(120,170,255,0)");
    ringCtx.fillStyle = halo;
    ringCtx.beginPath(); ringCtx.arc(0, 0, haloR, 0, Math.PI * 2); ringCtx.fill();
    // 外圈柔和暗影
    var shadow = ringCtx.createRadialGradient(0, 0, g.r * 0.9, 0, 0, g.r * 1.12);
    shadow.addColorStop(0, "rgba(0,0,0,0)");
    shadow.addColorStop(1, "rgba(0,0,0,0.45)");
    ringCtx.fillStyle = shadow;
    ringCtx.beginPath(); ringCtx.arc(0, 0, g.r * 1.12, 0, Math.PI * 2); ringCtx.fill();
    ringCtx.restore();
  }

  /* ============================================================
     笔尖星屑粒子
     ============================================================ */
  var dust = [];
  function spawnDust(x, y, warm) {
    for (var i = 0; i < 3; i++) {
      dust.push({
        x: x + rand(-3, 3), y: y + rand(-3, 3),
        vx: rand(-14, 14), vy: rand(-22, -4),
        life: rand(0.5, 0.9), max: 1, r: rand(0.8, 1.8),
        color: warm ? "#ffd9a8" : "#eaf2ff"
      });
    }
  }
  function updateDust(dt) {
    for (var i = dust.length - 1; i >= 0; i--) {
      var d = dust[i];
      d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 12 * dt;
      d.life -= dt;
      if (d.life <= 0) dust.splice(i, 1);
    }
  }
  function drawDust() {
    ctx.globalCompositeOperation = "lighter";
    dust.forEach(function (d) {
      ctx.globalAlpha = Math.max(0, d.life);
      ctx.fillStyle = d.color;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  /* ============================================================
     结尾粒子文字（聚拢点亮「元旦快乐！」）
     ============================================================ */
  var finaleParticles = [];
  var finaleTargets = [];
  var finaleBurst = null;

  function buildFinaleTargets() {
    // 离屏采样字形像素点
    var off = document.createElement("canvas");
    var fs = 92 * u;
    off.width = Math.max(1, Math.round(fs * FINALE_TEXT.length * 1.1));
    off.height = Math.max(1, Math.round(fs * 1.4));
    var octx = off.getContext("2d");
    octx.font = "600 " + fs + "px " + getFontStack();
    octx.textAlign = "right";
    octx.textBaseline = "middle";
    octx.fillStyle = "#fff";
    octx.fillText(FINALE_TEXT, off.width - 12 * u, off.height / 2);
    var data = octx.getImageData(0, 0, off.width, off.height).data;
    var pts = [];
    var step = Math.max(2, Math.round(fs / 28));
    for (var y = 0; y < off.height; y += step) {
      for (var x = 0; x < off.width; x += step) {
        if (data[(y * off.width + x) * 4 + 3] > 120) pts.push({ ox: x, oy: y });
      }
    }
    // 映射到屏幕右下区域（与 DOM #finale 对齐）
    var boxW = off.width, boxH = off.height;
    var boxRight = 70 * u, boxBottom = 0.18 * H;
    var boxX = W - boxRight - boxW, boxY = H - boxBottom - boxH;
    finaleTargets = pts.map(function (p) {
      return {
        x: Math.max(0, Math.min(W, boxX + p.ox)),
        y: Math.max(0, Math.min(H, boxY + p.oy))
      };
    });
    // 粒子数量随目标点缩放，上限 2000
    var maxN = Math.min(2000, Math.max(600, finaleTargets.length));
    finaleParticles = [];
    for (var i = 0; i < maxN; i++) {
      var tp = finaleTargets[Math.floor(i * finaleTargets.length / maxN)] || finaleTargets[0];
      finaleParticles.push(makeFinaleParticle(tp));
    }
  }

  function getFontStack() {
    return '"BrushLocal","Brush Script MT","Kaiti SC","STKaiti","KaiTi","楷体",cursive,serif';
  }

  function makeFinaleParticle(target) {
    var bx = 0.62 * W, by = 0.55 * H;
    var ang = rand(0, Math.PI * 2);
    var sp = rand(40, 220);
    return {
      tx: target.x, ty: target.y,
      x: bx, y: by,
      vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
      settled: false, ph: rand(0, Math.PI * 2),
      size: rand(1.0, 2.2), color: Math.random() < 0.15 ? "#ffd9a8" : "#eaf2ff"
    };
  }

  function updateFinale(dt, t) {
    if (t < T.finaleStart) {
      // 结尾时间窗之前：粒子停在爆点原点，DOM 结尾文字保持隐藏
      finaleParticles.forEach(function (pt) {
        pt.x = 0.62 * W; pt.y = 0.55 * H; pt.vx = 0; pt.vy = 0; pt.settled = false;
      });
      finaleEl.style.opacity = "0";
      return;
    }
    var p = clamp01((t - T.finaleStart) / (T.finaleEnd - T.finaleStart));
    var ease = easeOutCubic(p);
    if (state.playing) {
      finaleParticles.forEach(function (pt) {
        if (pt.settled) {
          pt.ph += dt * 2.2;
          return;
        }
        // 旋涡趋目标：弹簧 + 切向扰动
        var dx = pt.tx - pt.x, dy = pt.ty - pt.y;
        pt.vx += dx * 3.2 * dt; pt.vy += dy * 3.2 * dt;
        // 切向（旋涡）
        var tx = -dy, ty = dx, tl = Math.hypot(tx, ty) || 1;
        pt.vx += (tx / tl) * 60 * dt; pt.vy += (ty / tl) * 60 * dt;
        pt.vx *= (1 - 1.6 * dt); pt.vy *= (1 - 1.6 * dt);
        pt.x += pt.vx * dt; pt.y += pt.vy * dt;
        if (Math.hypot(dx, dy) < 6 * u) { pt.settled = true; pt.x = pt.tx; pt.y = pt.ty; }
      });
    }
    // DOM 文字随收敛度淡入
    finaleEl.style.opacity = ease.toFixed(3);
  }

  function drawFinale() {
    var t = state.t;
    if (t < T.finaleStart) return;
    ctx.globalCompositeOperation = "lighter";
    var settleFade = t > T.finaleEnd ? Math.max(0, 1 - (t - T.finaleEnd) * 0.7) : 1;
    finaleParticles.forEach(function (pt) {
      var tw = pt.settled ? 0.7 + 0.3 * Math.sin(pt.ph) : 1;
      ctx.globalAlpha = tw * settleFade;
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    // 成形后呼吸辉光
    if (t > T.finaleEnd) {
      var breath = 0.5 + 0.5 * Math.sin((t - T.finaleEnd) * 1.6);
      finaleEl.style.textShadow =
        "0 0 16px rgba(170,205,255," + (0.45 + 0.2 * breath).toFixed(2) + "), " +
        "0 0 42px rgba(140,180,255," + (0.3 + 0.15 * breath).toFixed(2) + "), " +
        "0 2px 8px rgba(0,0,0,0.5)";
    }
  }

  /* ---------------- 爆闪流星（24.8–25.4） ---------------- */
  function drawBurst(dt) {
    var t = state.t;
    if (t < T.burstStart || t > T.burstEnd + 0.8) return;
    var p = clamp01((t - T.burstStart) / (T.burstEnd - T.burstStart));
    var bx = 0.62 * W, by = 0.55 * H;
    var haloR = lerp(20 * u, 180 * u, easeOutCubic(p));
    ctx.globalCompositeOperation = "lighter";
    var g = ctx.createRadialGradient(bx, by, 0, bx, by, haloR);
    g.addColorStop(0, "rgba(255,255,255,0.95)");
    g.addColorStop(0.25, "rgba(200,225,255,0.55)");
    g.addColorStop(1, "rgba(180,210,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(bx, by, haloR, 0, Math.PI * 2); ctx.fill();
    drawStarCross(bx, by, haloR * 0.55, "#ffffff");
    ctx.globalCompositeOperation = "source-over";
  }

  /* ============================================================
     文字时间轴
     ============================================================ */
  function updateCopy(dt) {
    var t = state.t;
    var fs0 = isPortrait ? 42 : 64 * u;
    var fs1 = isPortrait ? 42 : 68 * u;

    // 标题
    var tp = clamp01((t - T.titleStart) / (T.titleEnd - T.titleStart));
    if (t < T.titleStart) {
      titleEl.style.opacity = 0;
    } else if (t <= T.titleEnd) {
      titleEl.style.opacity = clamp01(tp * 2).toFixed(3);
      titleEl.style.clipPath = "inset(0 " + ((1 - tp) * 100).toFixed(2) + "% 0 0)";
      titleEl.style.left = "50%";
      titleEl.style.top = "50%";
      titleEl.style.filter = tp < 1 ? "blur(" + ((1 - tp) * 1.4).toFixed(2) + "px)" : "none";
      titleEl.style.transform = "translate(-50%, calc(-50% + " + ((1 - tp) * 4).toFixed(1) + "px))";
      titleEl.style.fontSize = fs0 + "px";
      penDustOnElement(titleEl, tp);
    } else {
      // 位移到左上
      var mp = easeOutCubic(clamp01((t - T.titleMoveStart) / (T.titleMoveEnd - T.titleMoveStart)));
      titleEl.style.clipPath = "inset(0 0 0 0)";
      titleEl.style.opacity = 1;
      titleEl.style.left = lerp(W / 2, isPortrait ? 24 : 48 * u, mp) + "px";
      titleEl.style.top = lerp(H / 2, 40 * u, mp) + "px";
      titleEl.style.transform = "translate(0,0)";
      titleEl.style.filter = "none";
      titleEl.style.fontSize = lerp(fs0, fs1, mp) + "px";
    }

    // 小字（固定五句，沿用参考视频长文案时间表，按行索引分配）
    var lis = linesEl.querySelectorAll("li");
    lis.forEach(function (li, i) {
      var st = LINE_START[i] != null ? LINE_START[i] : LINE_START[0];
      var en = LINE_END[i] != null ? LINE_END[i] : st + 2.8;
      var p = clamp01((t - st) / (en - st));
      if (t < st) { li.style.opacity = 0; li.style.filter = "none"; return; }
      li.style.opacity = clamp01(p * 2.5).toFixed(3);
      li.style.clipPath = "inset(0 " + ((1 - p) * 100).toFixed(2) + "% 0 0)";
      li.style.filter = p < 1 ? "blur(" + ((1 - p) * 1.2).toFixed(2) + "px)" : "none";
      li.style.transform = "translateY(" + ((1 - p) * 4).toFixed(1) + "px)";
      if (p > 0 && p < 1) penDustOnElement(li, p);
    });
  }

  function penDustOnElement(el, p) {
    var rect = el.getBoundingClientRect();
    var x = rect.left + rect.width * p;
    var y = rect.top + rect.height / 2;
    spawnDust(x, y, true);
  }

  /* ============================================================
     主循环
     ============================================================ */
  function frame(ts) {
    if (!lastTs) lastTs = ts;
    var dt = Math.min((ts - lastTs) / 1000, 0.05); // clamp delta，切回标签页不跳变
    lastTs = ts;

    if (state.playing && !reducedMotion) state.t += dt;
    if (state.t >= 30.5) { state.finished = true; }

    render(dt);
    rafId = requestAnimationFrame(frame);
  }

  function render(dt) {
    var t = state.t;
    ctx.clearRect(0, 0, W, H);

    // 扩张结束瞬间 portal-inner（scale=1，与 #bg 同一张 cover 图）与全屏背景交叉淡化衔接；
    // 5.3s 之前 #bg 保持透明，圆形之外始终纯黑。
    var bgP = t <= T.portalExpandEnd ? 0 : easeInOutCubic((t - T.portalExpandEnd) / 0.2);
    bg.style.opacity = bgP.toFixed(3);

    drawPortal(t);

    // 光窗阶段：流星与闪烁星点仅在圆形窗内 clip 绘制，窗外纯黑、无星点/流星/光晕
    var inPortal = t <= T.portalExpandEnd;
    var g = inPortal ? portalGeometry(t) : null;
    if (inPortal) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(g.cx, g.cy, g.r, 0, Math.PI * 2);
      ctx.clip();
    }
    drawTwinkles(dt);
    updateMeteors(dt);
    drawMeteors();
    if (inPortal) ctx.restore();

    updateDust(dt);
    drawDust();
    drawBurst(dt);
    updateFinale(dt, t);
    drawFinale();
    updateCopy(dt);

    // 控件在终画面稳定后（27.4s）才淡入；重播时随 seek(0) 立即隐藏
    var controlsReady = t >= T.controlsShow;
    controls.classList.toggle("ready", controlsReady);
    btnAudio.disabled = !controlsReady;

    // 重播按钮 30s 后显示
    btnReplay.classList.toggle("show", t >= T.replayShow);

    // 祝福星海入口与文字条层：终帧后浮现；重播 seek(0) 时隐藏
    wishDock.classList.toggle("ready", t >= T.wishShow);
    var layerActive = reducedMotion || t >= 28.0;
    wishLayer.classList.toggle("active", layerActive);
    if (layerActive && wishState.loaded) startWishPool(); else stopWishPool();
  }

  /* ---------------- 调试钩子 ---------------- */
  function seek(s) {
    state.t = Math.max(0, Math.min(Number(s) || 0, 30.5));
    resetDynamic();
    render(0);
  }
  function resetDynamic() {
    clearWishStrips();
    meteors.length = 0; dust.length = 0; brightFired = {};
    finaleParticles.forEach(function (pt) {
      var bx = 0.62 * W, by = 0.55 * H;
      pt.x = bx; pt.y = by; pt.vx = 0; pt.vy = 0; pt.settled = false;
    });
  }
  window.__meteor = {
    seek: seek,
    pause: function () { state.playing = false; },
    play: function () { state.playing = true; },
    restart: function () { seek(0); state.playing = true; },
    state: function () {
      var visible = 0;
      for (var i = 0; i < meteors.length; i++) if (meteorVisible(meteors[i])) visible++;
      return {
        version: APP_VERSION,
        t: state.t,
        playing: state.playing,
        finished: state.finished,
        template: state.template,
        lines: activeLines(),
        meteors: visible,
        meteorsTotal: meteors.length,
        wishes: { count: wishState.wishes.length, loaded: wishState.loaded, error: wishState.error ? true : false }
      };
    },
    refreshWishes: refreshWishes,
    wishState: wishState
  };

  /* ============================================================
     祝福星海：共享 GET/PUT、表单、持久祝福星与星卡
     ============================================================ */
  function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
  function todayDate() { return new Date().toISOString().slice(0, 10); }
  function wishHash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h = (h ^ str.charCodeAt(i)) * 16777619; }
    return h >>> 0;
  }
  function makeWishId() {
    return "w_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }
  function wishByTs(a, b) { return a.ts - b.ts; }

  function normalizeWish(raw) {
    if (!raw || typeof raw !== "object") return null;
    var name = String(raw.name == null ? "" : raw.name).trim();
    var message = String(raw.message == null ? "" : raw.message).trim();
    if (!name || !message) return null;
    var nameChars = Array.from(name);
    var msgChars = Array.from(message);
    if (nameChars.length > NAME_MAX) name = nameChars.slice(0, NAME_MAX).join("");
    if (msgChars.length > MSG_MAX) message = msgChars.slice(0, MSG_MAX).join("");
    var id = String(raw.id == null ? "" : raw.id).trim();
    if (!id) id = makeWishId();
    var ts = Number(raw.ts);
    if (!isFinite(ts) || ts <= 0) ts = Date.now();
    var date = String(raw.date == null ? "" : raw.date).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) date = todayDate();
    return { id: id, name: name, message: message, date: date, ts: ts, x: null, y: null };
  }

  function normalizeNetError(err, timeoutMs) {
    if (err && (err.name === "AbortError" || err.name === "TimeoutError")) {
      var te = new Error("请求超时");
      te.name = "TimeoutError";
      te.timeoutMs = timeoutMs;
      return te;
    }
    return err || new Error("network-error");
  }

  function fetchJsonWithTimeout(url, options, timeoutMs) {
    if (typeof AbortController === "undefined") {
      return fetch(url, options).then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      });
    }
    var controller = new AbortController();
    var timer = setTimeout(function () { try { controller.abort(); } catch (e) {} }, timeoutMs);
    var opts = {};
    if (options) for (var k in options) if (Object.prototype.hasOwnProperty.call(options, k)) opts[k] = options[k];
    opts.signal = controller.signal;
    return fetch(url, opts).then(function (res) {
      return res.text().then(function (text) {
        clearTimeout(timer);
        if (!res.ok) throw new Error("HTTP " + res.status);
        try { return text ? JSON.parse(text) : {}; } catch (e) { throw new Error("invalid-json"); }
      }, function (err) {
        clearTimeout(timer);
        throw normalizeNetError(err, timeoutMs);
      });
    }, function (err) {
      clearTimeout(timer);
      throw normalizeNetError(err, timeoutMs);
    });
  }

  async function readWishList() {
    var obj = await fetchJsonWithTimeout(WISH_API_URL, {
      cache: "no-store",
      headers: { Accept: "application/json" }
    }, WISH_READ_TIMEOUT_MS);
    var arr = obj && obj.data && Array.isArray(obj.data.wishes) ? obj.data.wishes : [];
    return arr.map(normalizeWish).filter(Boolean).sort(wishByTs).slice(-WISH_MAX);
  }

  async function putWishList(list) {
    var body = {
      name: "meteor-wish-wishes",
      data: { app: "meteor-wish-wishes-v1", updatedAt: Date.now(), wishes: list }
    };
    return fetchJsonWithTimeout(WISH_API_URL, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body)
    }, WISH_WRITE_TIMEOUT_MS);
  }

  function clearWishRetry() {
    clearTimeout(wishState.retryTimer);
    wishState.retryTimer = null;
  }

  function scheduleWishRetry() {
    clearWishRetry();
    if (!wishState.error) return;
    var idx = Math.min(Math.max(wishState.retryStep - 1, 0), WISH_RETRY_DELAYS.length - 1);
    var delay = WISH_RETRY_DELAYS[idx];
    wishState.retryTimer = setTimeout(function () {
      wishState.retryTimer = null;
      refreshWishes("auto");
    }, delay);
  }

  async function refreshWishes(reason) {
    if (wishState.refreshing) return false;
    wishState.refreshing = true;
    clearWishRetry();
    updateWishDock();
    try {
      var list = await readWishList();
      wishState.wishes = list;
      wishState.loaded = true;
      wishState.error = null;
      wishState.retryStep = 0;
      wishState.lastLoadedAt = Date.now();
      renderWishStrips();
      if (wishLayer.classList.contains("active") && wishState.loaded && !wishState.started) startWishPool();
      updateWishDock();
      return true;
    } catch (err) {
      wishState.error = err;
      wishState.retryStep += 1;
      renderWishStrips();
      updateWishDock();
      scheduleWishRetry();
      return false;
    } finally {
      wishState.refreshing = false;
      updateWishDock();
    }
  }

  function retryWishesNow() {
    if (wishState.refreshing) return;
    clearWishRetry();
    wishState.retryStep = 0;
    refreshWishes("manual");
  }

  function getPendingWish(name, message) {
    var p = wishState.pending;
    if (!p) {
      p = { id: makeWishId(), name: name, message: message, date: todayDate(), ts: Date.now(), x: null, y: null };
      wishState.pending = p;
    } else {
      p.name = name;
      p.message = message;
      p.x = null;
      p.y = null;
    }
    return p;
  }

  async function submitWish(name, message) {
    if (wishState.submitting) throw new Error("正在提交中，请稍候");
    var wish = getPendingWish(name, message);
    var id = wish.id;
    wishState.submitting = true;
    try {
      var lastErr = null;
      for (var attempt = 1; attempt <= 2; attempt++) {
        var current;
        try { current = await readWishList(); } catch (e) {
          lastErr = e;
          if (attempt < 2) await sleep(800);
          continue;
        }
        var found = -1;
        for (var i = 0; i < current.length; i++) if (current[i].id === id) { found = i; break; }
        if (found >= 0) current[found] = wish; else current.push(wish);
        current = current.sort(wishByTs).slice(-WISH_MAX);
        try { await putWishList(current); } catch (e) {
          lastErr = e;
          if (attempt < 2) await sleep(1600);
          continue;
        }
        await sleep(450);
        var verify;
        try { verify = await readWishList(); } catch (e) {
          lastErr = e;
          if (attempt < 2) await sleep(800);
          continue;
        }
        if (verify.some(function (w) { return w.id === id; })) {
          wishState.wishes = verify;
          wishState.loaded = true;
          wishState.error = null;
          wishState.retryStep = 0;
          wishState.lastLoadedAt = Date.now();
          wishState.pending = null;
          clearWishRetry();
          onWishSaved(wish);
          return wish;
        }
        lastErr = new Error("verify-missing");
        if (attempt < 2) await sleep(800);
      }
      throw lastErr || new Error("submit-failed");
    } finally {
      wishState.submitting = false;
    }
  }

  function duplicateRecent(name, message) {
    var now = Date.now();
    wishState.recent = wishState.recent.filter(function (r) { return now - r.ts < 8000; });
    return wishState.recent.some(function (r) { return r.name === name && r.message === message; });
  }

  function blockedRects() {
    var selectors = ["#finale", "#controls", "#wish-dock"];
    var pad = isPortrait ? 14 : 28;
    return selectors.map(function (sel) {
      var el = document.getElementById(sel.slice(1));
      if (!el) return null;
      var r = el.getBoundingClientRect();
      return { left: r.left - pad, right: r.right + pad, top: r.top - pad, bottom: r.bottom + pad };
    }).filter(Boolean);
  }

  function rectsOverlap(a, b, gap) {
    gap = gap || 4;
    return !(a.right + gap <= b.left || b.right + gap <= a.left || a.bottom + gap <= b.top || b.bottom + gap <= a.top);
  }

  function batchCapacity() { return isPortrait ? 8 : 12; }

  function centerRect(anchor, width, height) {
    return { left: anchor.x - width / 2, right: anchor.x + width / 2, top: anchor.y - height / 2, bottom: anchor.y + height / 2 };
  }

  function stripGap() { return isPortrait ? 9 : 11; }

  function candidateAnchors(width, height) {
    var top = 90;
    var bottom = H - (isPortrait ? 150 : 120);
    var xs, ys;
    if (isPortrait) {
      xs = [0.31, 0.69];
      ys = [0.14, 0.25, 0.36, 0.47, 0.58, 0.69, 0.80];
    } else {
      xs = [0.15, 0.3, 0.45, 0.6, 0.75, 0.85];
      ys = [0.16, 0.28, 0.4, 0.52, 0.64, 0.76, 0.86];
    }
    var out = [];
    ys.forEach(function (fy) {
      xs.forEach(function (fx) {
        var x = Math.max(16 + width / 2, Math.min(W - 16 - width / 2, fx * W));
        var y = Math.max(top + height / 2, Math.min(bottom - height / 2, fy * H));
        out.push({ x: x, y: y });
      });
    });
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }

  function findAnchor(width, height, occupied) {
    var blocked = blockedRects();
    var gap = stripGap();
    var candidates = candidateAnchors(width, height);
    for (var relax = 0; relax < 2; relax++) {
      var useGap = relax === 0 ? gap : 0;
      var best = null;
      var bestScore = -1;
      for (var k = 0; k < candidates.length; k++) {
        var anchor = candidates[k];
        var r = centerRect(anchor, width, height);
        var inViewport = r.left >= 16 && r.right <= W - 16 && r.top >= 8 && r.bottom <= H - 8;
        var safeBlocked = blocked.every(function (b) { return b && !rectsOverlap(r, b, 2); });
        var safeStrips = occupied.every(function (b) { return b && !rectsOverlap(r, b, useGap); });
        if (!(inViewport && safeBlocked && safeStrips)) continue;
        var score = occupied.length ? Infinity : 0;
        for (var o = 0; o < occupied.length; o++) {
          var ox = (occupied[o].left + occupied[o].right) / 2;
          var oy = (occupied[o].top + occupied[o].bottom) / 2;
          var dx = anchor.x - ox;
          var dy = anchor.y - oy;
          score = Math.min(score, Math.sqrt(dx * dx + dy * dy));
        }
        if (score > bestScore) { bestScore = score; best = anchor; }
      }
      if (best) return best;
    }
    return null;
  }

  function bottomSafeY() { return H - (isPortrait ? 150 : 120); }

  function createStrip(wish, special) {
    var btn = document.createElement("button");
    btn.type = "button";
    var longMsg = Array.from(wish.message).length > 36;
    btn.className = "wish-strip " + (wishHash(wish.id) % 100 < 65 ? "warm" : "white") + (longMsg ? " long" : "") + (special ? " special" : "");
    btn.dataset.id = wish.id;
    btn.setAttribute("aria-label", wish.name + "：" + wish.message);
    btn.style.setProperty("--drift", rand(8, 14).toFixed(2) + "s");
    btn.style.setProperty("--breath", rand(2.8, 4.6).toFixed(2) + "s");
    btn.style.setProperty("--dx", rand(-6, 6).toFixed(1) + "px");

    var text = document.createElement("span");
    text.className = "strip-text";
    text.textContent = wish.message;
    btn.appendChild(text);

    btn.addEventListener("click", function (e) { e.stopPropagation(); openWishCard(wish.id); });
    return btn;
  }

  function placeStrip(wish, special, occupied) {
    var el = createStrip(wish, special);
    el.style.left = W / 2 + "px";
    el.style.top = (H + 90) + "px";
    wishLayer.appendChild(el);
    var box = el.getBoundingClientRect();
    var width = box.width || (isPortrait ? 260 : 360);
    var height = box.height || 48;
    var anchor = findAnchor(width, height, occupied || wishState.active.map(function (r) { return r.anchorRect; }));
    if (!anchor) { el.remove(); return null; }
    var rec = {
      wish: wish, el: el, anchor: anchor, special: !!special,
      anchorRect: centerRect(anchor, width, height),
      width: width, height: height, floatTimer: null
    };
    return rec;
  }

  function batchWishes() {
    var all = wishState.wishes;
    var cap = batchCapacity();
    if (!all.length) return [];
    if (all.length <= cap) return all.slice();
    var start = wishState.batchCursor % all.length;
    var out = [];
    for (var k = 0; k < cap; k++) out.push(all[(start + k) % all.length]);
    wishState.batchCursor = (start + cap) % all.length;
    return out;
  }

  function clearWishTimers() {
    wishState.timers.rise.forEach(clearTimeout);
    wishState.timers.rise = [];
    clearTimeout(wishState.timers.hold);
    clearTimeout(wishState.timers.fade);
    clearTimeout(wishState.timers.next);
    wishState.timers.hold = wishState.timers.fade = wishState.timers.next = null;
  }

  function renderBatch() {
    clearWishTimers();
    var old = wishState.active;
    wishState.active = [];
    old.forEach(function (rec) { rec.el.remove(); });

    var wishes = batchWishes();
    var occupied = [];
    var recs = wishes.map(function (wish) {
      var rec = placeStrip(wish, false, occupied);
      if (rec) occupied.push(rec.anchorRect);
      return rec;
    }).filter(Boolean);
    wishState.active = recs;

    var stagger = reducedMotion || recs.length <= 1 ? 0 : Math.min(WISH_STAGGER_MS, WISH_STAGGER_MS / recs.length);
    recs.forEach(function (rec, index) {
      var timer = setTimeout(function () {
        rec.el.style.left = rec.anchor.x + "px";
        rec.el.style.top = rec.anchor.y + "px";
        rec.el.classList.add("rise");
        rec.floatTimer = setTimeout(function () { rec.el.classList.add("float"); }, WISH_RISE_MS);
      }, reducedMotion ? 0 : index * stagger);
      wishState.timers.rise.push(timer);
    });

    if (!reducedMotion && recs.length) {
      wishState.timers.hold = setTimeout(leaveBatch, WISH_HOLD_MS + WISH_STAGGER_MS);
    }
  }

  function leaveBatch() {
    wishState.active.forEach(function (rec) {
      clearTimeout(rec.floatTimer);
      rec.el.classList.add("leaving");
    });
    wishState.timers.fade = setTimeout(function () {
      wishState.active.forEach(function (rec) { rec.el.remove(); });
      wishState.active = [];
      wishState.timers.next = setTimeout(renderBatch, WISH_NEXT_GAP_MS);
    }, WISH_FADE_MS);
  }

  function startWishPool() {
    wishState.started = true;
    if (!wishState.active.length && wishState.wishes.length) renderBatch();
  }

  function stopWishPool() {
    clearWishTimers();
    wishState.started = false;
  }

  function clearWishStrips() {
    clearWishTimers();
    wishState.active.forEach(function (rec) { rec.el.remove(); });
    wishState.active = [];
    wishState.batchCursor = 0;
  }

  function renderWishStrips() {
    var ids = new Set(wishState.wishes.map(function (w) { return w.id; }));
    wishState.active.forEach(function (rec) {
      if (!ids.has(rec.wish.id)) rec.el.remove();
    });
    wishState.active = wishState.active.filter(function (rec) { return ids.has(rec.wish.id); });
    if (wishLayer.classList.contains("active")) renderBatch();
  }

  function relayoutWishStrips() {
    var occupied = [];
    wishState.active.forEach(function (rec) {
      var anchor = findAnchor(rec.width, rec.height, occupied);
      if (!anchor) return;
      rec.anchor = anchor;
      rec.anchorRect = centerRect(anchor, rec.width, rec.height);
      occupied.push(rec.anchorRect);
      rec.el.style.left = anchor.x + "px";
      rec.el.style.top = anchor.y + "px";
    });
  }

  var toastTimer = null;
  var wishAutoCloseTimer = null;
  function showWishToast() {
    wishToast.textContent = "已点亮你的愿望星";
    wishToast.hidden = false;
    wishToast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      wishToast.classList.remove("show");
      wishToast.hidden = true;
    }, 2500);
  }

  function removeActiveRec(rec) {
    if (!rec) return;
    clearTimeout(rec.floatTimer);
    wishState.active = wishState.active.filter(function (r) { return r !== rec; });
    rec.el.remove();
  }

  function onWishSaved(wish) {
    var old = wishState.active.find(function (r) { return r.wish.id === wish.id; });
    removeActiveRec(old);

    var occupied = wishState.active.map(function (r) { return r.anchorRect; });
    var rec = placeStrip(wish, true, occupied);
    if (!rec) {
      var ordered = wishState.active.slice().sort(function (a, b) { return b.anchor.y - a.anchor.y; });
      var replaced = ordered.find(function (r) { return !r.special; }) || ordered[0];
      removeActiveRec(replaced);
      occupied = wishState.active.map(function (r) { return r.anchorRect; });
      rec = placeStrip(wish, true, occupied);
    }
    if (rec) {
      wishState.active.push(rec);
      var timer = setTimeout(function () {
        rec.el.style.left = rec.anchor.x + "px";
        rec.el.style.top = rec.anchor.y + "px";
        rec.el.classList.add("rise");
        rec.floatTimer = setTimeout(function () { rec.el.classList.add("float"); }, WISH_RISE_MS);
      }, reducedMotion ? 0 : 120);
      wishState.timers.rise.push(timer);
    }
    showWishToast();
    updateWishDock();
  }

  function updateWishDock() {
    if (!wishCount) return;
    if (wishState.error) {
      wishCount.textContent = wishState.refreshing ? "正在重连星海…" : "星海暂未连上";
    } else if (wishState.loaded) {
      wishCount.textContent = "已有 " + wishState.wishes.length + " 颗愿望星";
    } else {
      wishCount.textContent = "正在数星…";
    }
    if (wishRetry) {
      wishRetry.hidden = !wishState.error;
      wishRetry.disabled = !!wishState.refreshing;
      if (wishRetryLabel) wishRetryLabel.textContent = wishState.refreshing ? "正在重连…" : "重试连接星海";
    }
  }

  function syncWishCounts() {
    nameCount.textContent = Array.from(wishName.value).length + "/" + NAME_MAX;
    msgCount.textContent = Array.from(wishMessage.value).length + "/" + MSG_MAX;
  }

  function showWishError(message) {
    wishError.textContent = message;
    wishError.hidden = false;
  }

  function syncPendingDraft() {
    if (!wishState.pending) return;
    wishState.pending.name = Array.from(wishName.value.trim()).slice(0, NAME_MAX).join("");
    wishState.pending.message = Array.from(wishMessage.value.trim()).slice(0, MSG_MAX).join("");
  }

  function resetWishForm() {
    wishFormView.hidden = false;
    wishSuccessView.hidden = true;
    wishError.hidden = true;
    wishSubmit.disabled = false;
    if (wishState.pending) {
      wishName.value = wishState.pending.name;
      wishMessage.value = wishState.pending.message;
      wishSubmit.textContent = "重试提交 ✦";
      showWishError("上次的愿望已保留，点击“重试提交”即可。");
    } else {
      wishName.value = "";
      wishMessage.value = "";
      wishSubmit.textContent = "放一颗愿望星 ✦";
    }
    syncWishCounts();
  }

  function openWishDialog() {
    clearTimeout(wishAutoCloseTimer);
    wishState.dialogOpen = true;
    resetWishForm();
    wishDialog.showModal();
    wishName.focus();
  }

  function closeWishDialog() {
    wishState.dialogOpen = false;
    if (wishDialog.open) wishDialog.close();
  }

  function openWishCard(id) {
    var wish = wishState.wishes.find(function (w) { return w.id === id; });
    if (!wish) return;
    wishState.cardOpen = true;
    wishCard.hidden = false;
    wishCardName.textContent = wish.name;
    wishCardMessage.textContent = wish.message;
    wishCardDate.textContent = wish.date;
    wishCard.classList.add("open");
  }

  function closeWishCard() {
    wishState.cardOpen = false;
    wishCard.classList.remove("open");
    wishCard.hidden = true;
  }

  function initWishUI() {
    btnWishEntry.addEventListener("click", function (e) { e.stopPropagation(); openWishDialog(); });
    wishRetry.addEventListener("click", function (e) { e.stopPropagation(); retryWishesNow(); });
    wishName.addEventListener("input", function () { syncWishCounts(); syncPendingDraft(); });
    wishMessage.addEventListener("input", function () { syncWishCounts(); syncPendingDraft(); });

    wishCancel.addEventListener("click", function (e) { e.stopPropagation(); closeWishDialog(); });
    wishClose.addEventListener("click", function (e) { e.stopPropagation(); closeWishDialog(); });
    wishDialog.addEventListener("click", function (e) { if (e.target === wishDialog) closeWishDialog(); });
    wishDialog.addEventListener("close", function () { wishState.dialogOpen = false; });

    wishSubmit.addEventListener("click", async function (e) {
      e.stopPropagation();
      var name = Array.from(wishName.value.trim()).slice(0, NAME_MAX).join("");
      var message = Array.from(wishMessage.value.trim()).slice(0, MSG_MAX).join("");
      if (!name) { showWishError("请先写下你的称呼。"); return; }
      if (!message) { showWishError("祝福内容不能为空。"); return; }
      if (duplicateRecent(name, message)) { showWishError("已经提交过啦，稍后再写一条新的吧。"); return; }
      wishError.hidden = true;
      wishSubmit.disabled = true;
      wishSubmit.textContent = "正在升起…";
      try {
        var wish = await submitWish(name, message);
        wishState.recent.push({ name: name, message: message, ts: Date.now() });
        wishSuccessView.hidden = true;
        wishFormView.hidden = true;
        wishSuccessCount.textContent = "你是第 " + wishState.wishes.length + " 颗愿望星";
        wishSuccessView.hidden = false;
        // 成功态短暂停留后自动收起，让底部中央升起的高亮文字条与光晕呼吸完整可见；toast 继续提示
        clearTimeout(wishAutoCloseTimer);
        wishAutoCloseTimer = setTimeout(function () { closeWishDialog(); }, 700);
      } catch (err) {
        var offline = navigator.onLine === false || (err && err.name === "TypeError");
        showWishError(offline
          ? "离线预览中，愿望已保留，联网后点击“重试提交”即可。"
          : "愿望星暂时没能升入星海，内容已保留，请点击“重试提交”。");
        wishSubmit.disabled = false;
        wishSubmit.textContent = "重试提交 ✦";
      }
    });

    wishAgain.addEventListener("click", function (e) { e.stopPropagation(); resetWishForm(); });
    wishCloseCard.addEventListener("click", function (e) { e.stopPropagation(); closeWishDialog(); });

    wishCardClose.addEventListener("click", function (e) { e.stopPropagation(); closeWishCard(); });
    wishCard.addEventListener("click", function (e) { if (e.target === wishCard) closeWishCard(); });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && wishState.cardOpen) closeWishCard();
    });

    window.addEventListener("online", function () {
      if (wishState.error || !wishState.loaded) retryWishesNow();
    });
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && (wishState.error || !wishState.loaded)) retryWishesNow();
    });

    syncWishCounts();
    refreshWishes("initial");
  }

  /* ============================================================
     交互：重播 / 环境音
     ============================================================ */
  function restart() { seek(0); state.playing = true; }

  // 仅 R 键重播；输入框内或带修饰键时不触发，避免误触
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (wishState.dialogOpen || wishState.cardOpen) return;
    var tgt = e.target;
    if (tgt && (tgt.tagName === "INPUT" || tgt.tagName === "TEXTAREA" || tgt.isContentEditable)) return;
    if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      restart();
    }
  });

  // 注意：页面不再监听全局 click 重播。画面空白、文字、控件容器的点击都不会重启，
  // 只有明确的「重播」按钮（#btn-replay）与 R 键会从头播放。
  btnReplay.addEventListener("click", function (e) { e.stopPropagation(); restart(); });

  /* ---- 环境音（WebAudio 合成，无外部音频） ---- */
  var audio = { ctx: null, on: false, nodes: [], chimeTimer: null };
  function ensureAudio() {
    if (!audio.ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new AC();
    }
    return audio.ctx;
  }
  function startAudio() {
    var ac = ensureAudio();
    if (ac.state === "suspended") ac.resume();
    var master = ac.createGain();
    master.gain.value = 0.0;
    master.connect(ac.destination);
    audio.nodes.push(master);

    // pad：双振荡器 + 低通 + 缓慢音量起伏
    var padGain = ac.createGain(); padGain.gain.value = 0.16;
    var filter = ac.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 900;
    padGain.connect(filter); filter.connect(master);
    [110, 164.8, 220].forEach(function (freq, i) {
      var osc = ac.createOscillator();
      osc.type = i === 2 ? "triangle" : "sine";
      osc.frequency.value = freq;
      var og = ac.createGain(); og.gain.value = i === 2 ? 0.25 : 0.4;
      osc.connect(og); og.connect(padGain);
      osc.start();
      audio.nodes.push(osc, og);
    });
    var lfo = ac.createOscillator(); lfo.frequency.value = 0.12;
    var lfoG = ac.createGain(); lfoG.gain.value = 0.05;
    lfo.connect(lfoG); lfoG.connect(master.gain);
    lfo.start(); audio.nodes.push(lfo, lfoG);
    master.gain.linearRampToValueAtTime(0.5, ac.currentTime + 1.2);

    // 稀疏风铃
    function chime() {
      if (!audio.on) return;
      var o = ac.createOscillator();
      var g = ac.createGain();
      o.type = "sine";
      o.frequency.value = pick([523.25, 659.25, 783.99, 880, 1046.5]);
      g.gain.setValueAtTime(0.0, ac.currentTime);
      g.gain.linearRampToValueAtTime(0.08, ac.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 2.2);
      o.connect(g); g.connect(master);
      o.start(); o.stop(ac.currentTime + 2.4);
      audio.chimeTimer = setTimeout(chime, rand(1800, 4200));
    }
    audio.chimeTimer = setTimeout(chime, 1200);
  }
  function stopAudio() {
    audio.on = false;
    if (audio.chimeTimer) clearTimeout(audio.chimeTimer);
    audio.nodes.forEach(function (n) {
      try { if (n.stop) n.stop(); if (n.disconnect) n.disconnect(); } catch (e) {}
    });
    audio.nodes = [];
    if (audio.ctx) audio.ctx.close(); audio.ctx = null;
  }
  btnAudio.addEventListener("click", function (e) {
    e.stopPropagation();
    audio.on = !audio.on;
    btnAudio.classList.toggle("active", audio.on);
    if (audio.on) startAudio(); else stopAudio();
  });

  /* ---------------- 启动 ---------------- */
  function init() {
    var q = new URLSearchParams(location.search);
    renderLines();
    resize();
    preloadBackground();
    initSprites();
    initTwinkles();
    initWishUI();

    // URL 定帧 ?t=秒（?template 参数已移除，文案固定唯一）
    if (q.has("t")) { seek(parseFloat(q.get("t"))); state.playing = false; }

    if (reducedMotion) {
      // 直接呈现最终静态画面
      seek(29.5);
      state.playing = false;
      render(0);
      return;
    }
    rafId = requestAnimationFrame(frame);
  }

  window.addEventListener("resize", resize);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
