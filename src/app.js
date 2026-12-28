/* ============================================================
   流星寄语 · 元旦快乐 — app.js（纯原生 canvas + rAF，无框架）
   单一时钟驱动，单位：秒。调试钩子 window.__meteor。
   ============================================================ */
(function () {
  "use strict";

  /* ---------------- 固定文案（逐字，不得改动） ---------------- */
  var TITLE_TEXT = "我向流星许愿，";
  var FINALE_TEXT = "元旦快乐！";
  var STORE_KEY = "meteor-wish-lines-v1";
  var TPL_KEY = "meteor-wish-template-v1";

  // 长笺版（视频原版，五句 + 原时间表）
  var LONG_LINES = [
    "愿你眼里常有星河，心中亦有热爱；",
    "愿所有奔赴都有回响，",
    "所有等待都不被辜负。",
    "愿前路璀璨，万事顺意，",
    "岁岁皆有星光相伴。"
  ];

  // 两套内置模板：短笺（默认，三句）/ 长笺（视频原版，五句）
  var TEMPLATES = {
    short: {
      label: "短笺",
      lines: ["愿新岁有光，", "岁岁安然，", "万事如愿，"],
      lineStart: [10.6, 13.4, 16.2],
      lineEnd:   [13.4, 16.2, 18.5]
    },
    long: {
      label: "长笺",
      lines: LONG_LINES,
      lineStart: [10.6, 13.8, 16.6, 19.4, 22.2],
      lineEnd:   [13.8, 16.6, 19.4, 22.2, 24.8]
    }
  };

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
    replayShow: 30.0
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
  var btnWish = document.getElementById("btn-wish");
  var btnAudio = document.getElementById("btn-audio");
  var btnTemplate = document.getElementById("btn-template");
  var btnReplay = document.getElementById("btn-replay");
  var dialog = document.getElementById("wish-dialog");
  var wishForm = document.getElementById("wish-form");
  var wishRows = document.getElementById("wish-rows");

  var ringCtx = ringCanvas.getContext("2d");
  var ctx = stage.getContext("2d");

  /* ---------------- 状态 ---------------- */
  var W = 0, H = 0, DPR = 1, u = 1, isPortrait = false;
  var state = { t: 0, playing: true, finished: false, template: "short" };
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var rafId = 0;
  var lastTs = 0;
  var wishLines = loadWish(); // 自定义心愿；空数组表示使用当前内置模板

  function activeLines() {
    return wishLines.length ? wishLines : TEMPLATES[state.template].lines;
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

  function loadWish() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        var arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length) return arr.slice(0, 5);
      }
    } catch (e) { /* 隐私模式等场景下静默兜底 */ }
    return [];
  }
  function saveWish(arr) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(arr)); } catch (e) {}
  }
  function loadTemplate() {
    try {
      var raw = localStorage.getItem(TPL_KEY);
      if (raw) {
        var v = JSON.parse(raw);
        if (TEMPLATES[v]) return v;
      }
    } catch (e) {}
    return "short";
  }
  function saveTemplate(name) {
    try { localStorage.setItem(TPL_KEY, JSON.stringify(name)); } catch (e) {}
  }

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
     流星雨
     ============================================================ */
  var meteors = [];
  var spawnAcc = 0;
  var brightSchedule = [4.0, 7.0]; // 时间轴上强制的亮流星
  var brightFired = {};

  var COOL = ["#eef4ff", "#d8e6ff", "#cfe0ff", "#ffffff", "#bcd4ff"];
  var WARM = ["#ffd9a8", "#ffc98a", "#ffe3c2"];

  function spawnMeteor(bright) {
    var warm = Math.random() < 0.15;
    var speed = bright ? rand(1500, 2200) : rand(900, 2400);
    var dirX = 2.1, dirY = 1;
    var len = Math.hypot(dirX, dirY);
    dirX /= len; dirY /= len;
    // 从左上/上方边界生成，保证轨迹落向右下
    var startTop = Math.random() < 0.6;
    var x, y;
    if (startTop) { x = rand(-W * 0.1, W * 0.9); y = rand(-H * 0.25, -H * 0.05); }
    else { x = rand(-W * 0.25, -W * 0.05); y = rand(-H * 0.1, H * 0.6); }
    var tail = bright ? rand(260, 420) : rand(80, 220);
    meteors.push({
      x: x, y: y, vx: dirX * speed, vy: dirY * speed,
      tail: tail, bright: !!bright,
      color: warm ? pick(WARM) : pick(COOL),
      life: 1, decay: rand(0.25, 0.5)
    });
  }

  function updateMeteors(dt) {
    var t = state.t;
    // 生成速率 8–12 / s；开场光窗阶段少量
    var rate = t < T.portalExpandEnd ? 5 : rand(8, 12);
    spawnAcc += dt * rate;
    while (spawnAcc >= 1) { spawnAcc -= 1; spawnMeteor(false); }

    brightSchedule.forEach(function (bt) {
      if (!brightFired[bt] && t >= bt) { brightFired[bt] = true; spawnMeteor(true); }
    });
    // 每 3–4s 一颗常规亮流星（光窗扩张完成后再出现）
    if (!state.finished && t > T.portalExpandEnd &&
        Math.floor(t / 3.5) !== Math.floor((t - dt) / 3.5)) spawnMeteor(true);

    for (var i = meteors.length - 1; i >= 0; i--) {
      var m = meteors[i];
      m.x += m.vx * dt; m.y += m.vy * dt;
      m.life -= m.decay * dt * 0.25;
      if (m.life <= 0 || m.x > W + m.tail || m.y > H + m.tail) meteors.splice(i, 1);
    }
    // 同屏上限 28
    if (meteors.length > 28) meteors.splice(0, meteors.length - 28);
  }

  function drawMeteors() {
    ctx.globalCompositeOperation = "lighter";
    meteors.forEach(function (m) {
      var tailX = -m.vx / Math.hypot(m.vx, m.vy) * m.tail;
      var tailY = -m.vy / Math.hypot(m.vx, m.vy) * m.tail;
      var grad = ctx.createLinearGradient(m.x, m.y, m.x + tailX, m.y + tailY);
      grad.addColorStop(0, m.color);
      grad.addColorStop(0.25, m.color + "cc");
      grad.addColorStop(1, "rgba(180,210,255,0)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = m.bright ? 2.4 : rand(1, 1.6);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(m.x + tailX, m.y + tailY);
      ctx.globalAlpha = Math.max(0, m.life);
      ctx.stroke();
      // 头部亮核 + 柔光晕
      ctx.globalAlpha = Math.max(0, m.life);
      var r = m.bright ? 5 : 3;
      var g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, r * 3);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.4, m.color);
      g.addColorStop(1, "rgba(180,210,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(m.x, m.y, r * 3, 0, Math.PI * 2); ctx.fill();
      if (m.bright) drawStarCross(m.x, m.y, r * 4, m.color);
    });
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

  /* ---------------- 轻微闪烁背景亮星 ---------------- */
  var twinkles = [];
  function initTwinkles() {
    twinkles = [];
    var n = 16;
    for (var i = 0; i < n; i++) {
      twinkles.push({ x: rand(0, W), y: rand(0, H), r: rand(0.8, 1.8), ph: rand(0, Math.PI * 2), sp: rand(0.8, 1.8) });
    }
  }
  function drawTwinkles(dt) {
    ctx.globalCompositeOperation = "lighter";
    twinkles.forEach(function (s) {
      s.ph += s.sp * dt;
      var a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(s.ph));
      ctx.globalAlpha = a;
      ctx.fillStyle = "#dfeaff";
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    });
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
      var period = 4.4;
      cx += 0.18 * W * Math.sin((2 * Math.PI * t) / period);
    } else {
      var p = easeInOutCubic((t - T.portalDriftEnd) / (T.portalExpandEnd - T.portalDriftEnd));
      var maxR = Math.hypot(W, H) / 2;
      r = lerp(baseR, maxR, p);
    }
    return { cx: cx, cy: cy, r: r };
  }

  function drawPortal(t) {
    if (t > T.portalExpandEnd) {
      portal.style.opacity = 0;
      ringCtx.clearRect(0, 0, W, H);
      return;
    }
    portal.style.opacity = 1;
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
    var ringAlpha = t <= T.portalDriftEnd ? 1 : Math.max(0, 1 - expandP);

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
    // 外圈柔和暗影
    var shadow = ringCtx.createRadialGradient(0, 0, g.r * 0.9, 0, 0, g.r * 1.12);
    shadow.addColorStop(0, "rgba(0,0,0,0)");
    shadow.addColorStop(1, "rgba(0,0,0,0.45)");
    ringCtx.fillStyle = shadow;
    ringCtx.beginPath(); ringCtx.arc(0, 0, g.r * 1.12, 0, Math.PI * 2); ringCtx.fill();
    ringCtx.restore();

    if (t > T.portalExpandEnd) portal.style.opacity = 0;
    else portal.style.opacity = 1;
  }

  /* ============================================================
     笔尖星屑粒子
     ============================================================ */
  var dust = [];
  function spawnDust(x, y) {
    for (var i = 0; i < 3; i++) {
      dust.push({
        x: x + rand(-3, 3), y: y + rand(-3, 3),
        vx: rand(-14, 14), vy: rand(-22, -4),
        life: rand(0.5, 0.9), max: 1, r: rand(0.8, 1.8)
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
      ctx.fillStyle = "#eaf2ff";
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
    ctx.globalCompositeOperation = "lighter";
    var t = state.t;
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
      titleEl.style.transform = "translate(-50%,-50%)";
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
      titleEl.style.fontSize = lerp(fs0, fs1, mp) + "px";
    }

    // 小字（时间表随当前模板；自定义心愿沿用模板时间表按行索引分配）
    var tpl = TEMPLATES[state.template];
    var lis = linesEl.querySelectorAll("li");
    lis.forEach(function (li, i) {
      var st = tpl.lineStart[i] != null ? tpl.lineStart[i] : tpl.lineStart[0];
      var en = tpl.lineEnd[i] != null ? tpl.lineEnd[i] : st + 2.8;
      var p = clamp01((t - st) / (en - st));
      if (t < st) { li.style.opacity = 0; return; }
      li.style.opacity = clamp01(p * 2.5).toFixed(3);
      li.style.clipPath = "inset(0 " + ((1 - p) * 100).toFixed(2) + "% 0 0)";
      if (p > 0 && p < 1) penDustOnElement(li, p);
    });
  }

  function penDustOnElement(el, p) {
    var rect = el.getBoundingClientRect();
    var x = rect.left + rect.width * p;
    var y = rect.top + rect.height / 2;
    spawnDust(x, y);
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

    // 背景图仅在圆形已覆盖到四角（扩张收尾 0.12s）才迅速显现；扩张期间窗外保持纯黑
    var bgStart = T.portalExpandEnd - 0.12;
    var bgP = t <= bgStart ? 0 : clamp01((t - bgStart) / 0.12);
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
    btnWish.disabled = !controlsReady;
    btnAudio.disabled = !controlsReady;
    btnTemplate.disabled = !controlsReady;

    // 重播按钮 30s 后显示
    btnReplay.classList.toggle("show", t >= T.replayShow);
  }

  /* ---------------- 调试钩子 ---------------- */
  function seek(s) {
    state.t = Math.max(0, Math.min(Number(s) || 0, 30.5));
    resetDynamic();
    render(0);
  }
  function resetDynamic() {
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
    setTemplate: switchTemplate,
    state: function () {
      return { t: state.t, playing: state.playing, finished: state.finished, template: state.template, lines: activeLines() };
    }
  };

  /* ============================================================
     交互：重播 / 心愿编辑 / 环境音
     ============================================================ */
  function restart() { seek(0); state.playing = true; }

  function updateTemplateLabel() {
    var lbl = btnTemplate.querySelector(".ctl-label");
    if (lbl) lbl.textContent = TEMPLATES[state.template].label;
  }
  // 切换内置模板：放弃自定义心愿，回到所选模板并从头重播
  function switchTemplate(name) {
    if (!TEMPLATES[name]) name = "short";
    state.template = name;
    wishLines = [];
    try { localStorage.removeItem(STORE_KEY); } catch (e) {}
    saveTemplate(name);
    renderLines();
    updateTemplateLabel();
    restart();
  }

  // 仅 R 键重播；弹窗打开、输入框内或带修饰键时不触发，避免误触
  document.addEventListener("keydown", function (e) {
    if (dialog.open || e.ctrlKey || e.metaKey || e.altKey) return;
    var tgt = e.target;
    if (tgt && (tgt.tagName === "INPUT" || tgt.tagName === "TEXTAREA" || tgt.isContentEditable)) return;
    if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      restart();
    }
  });

  // 注意：页面不再监听全局 click 重播。画面空白、文字、控件容器与弹窗的点击都不会重启，
  // 只有明确的「重播」按钮（#btn-replay）与 R 键会从头播放。
  btnReplay.addEventListener("click", function (e) { e.stopPropagation(); restart(); });

  /* ---- 心愿编辑 ---- */
  function openWish() {
    wishRows.innerHTML = "";
    activeLines().forEach(function (text, i) {
      var inp = document.createElement("input");
      inp.type = "text";
      inp.maxLength = 18;
      inp.value = text;
      inp.dataset.index = i;
      wishRows.appendChild(inp);
    });
    dialog.showModal();
  }
  btnWish.addEventListener("click", function (e) { e.stopPropagation(); openWish(); });
  btnTemplate.addEventListener("click", function (e) {
    e.stopPropagation();
    switchTemplate(state.template === "short" ? "long" : "short");
  });

  wishForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var arr = [];
    wishRows.querySelectorAll("input").forEach(function (inp) {
      var v = inp.value.trim().slice(0, 18);
      if (v) arr.push(v);
    });
    wishLines = arr.slice(0, 5);
    saveWish(wishLines);
    renderLines();
    dialog.close();
    restart();
  });
  document.getElementById("wish-cancel").addEventListener("click", function () { dialog.close(); });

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
    state.template = loadTemplate();
    var q = new URLSearchParams(location.search);
    if (q.has("template") && TEMPLATES[q.get("template")]) state.template = q.get("template");
    updateTemplateLabel();
    renderLines();
    resize();
    preloadBackground();
    initTwinkles();

    // URL 定帧 ?t=秒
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
