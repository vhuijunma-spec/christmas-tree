/* 手势粒子揭示层：
   捏合第1次 → 粒子组成阿拉伯数字「1」
   捏合第2次 → 粒子组成数字「2」
   捏合第3次 → 粒子组成数字「3」
   然后 → 数字散开 + 圣诞树散开 → 粒子组成「徐文静，今天你开心吗？」 */
(function () {
  'use strict';

  var canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:60;';
  document.body.appendChild(canvas);
  var ctx = canvas.getContext('2d');
  var W = 0, H = 0, DPR = 1;
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.floor(W * DPR); canvas.height = Math.floor(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  var COLORS = ['#ffd98a', '#ffb3a7', '#9fd8ff', '#7ee0a3', '#ff9ef0', '#ffffff'];
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

  // ---------- 文字采样：把文字/数字变成粒子目标点 ----------
  function sampleText(lines, fontSize, centerY) {
    var off = document.createElement('canvas');
    var lineGap = Math.floor(fontSize * 1.3);
    var cw = Math.floor(W * 0.96);
    var ch = Math.ceil(lineGap * lines.length + fontSize);
    off.width = cw; off.height = ch;
    var o = off.getContext('2d');
    o.fillStyle = '#fff';
    o.font = '600 ' + fontSize + 'px "PingFang SC","Microsoft YaHei","Noto Serif SC",serif';
    o.textAlign = 'center';
    o.textBaseline = 'middle';
    for (var i = 0; i < lines.length; i++) {
      o.fillText(lines[i], cw / 2, fontSize / 2 + i * lineGap + fontSize * 0.4);
    }
    var data = o.getImageData(0, 0, cw, ch).data;
    var pts = [];
    var step = 3;
    for (var y = 0; y < ch; y += step) {
      for (var x = 0; x < cw; x += step) {
        if (data[(y * cw + x) * 4 + 3] > 128) {
          pts.push({ x: (x - cw / 2) + W / 2, y: (y - ch / 2) + centerY });
        }
      }
    }
    return pts;
  }

  var particles = [];

  function formText(lines, fontSize, centerY, fromScatter) {
    var targets = sampleText(lines, fontSize, centerY);
    var old = particles.length;
    for (var j = 0; j < targets.length; j++) {
      var t = targets[j];
      var x, y;
      if (fromScatter) {
        // 从中心散开的位置出发
        x = W / 2 + rand(-W * 0.15, W * 0.15);
        y = H * 0.5 + rand(-H * 0.15, H * 0.15);
      } else {
        x = rand(W * 0.15, W * 0.85);
        y = rand(H * 0.15, H * 0.85);
      }
      particles.push({
        x: x, y: y, tx: t.x, ty: t.y,
        r: rand(1.6, 3.2), color: pick(COLORS),
        vx: rand(-1, 1), vy: rand(-1, 1), life: 1, kind: 'text'
      });
    }
  }

  // 圣诞树散开的爆裂粒子
  function spawnBurst() {
    for (var i = 0; i < 70; i++) {
      var a = rand(0, Math.PI * 2), sp = rand(3, 10);
      particles.push({
        x: W / 2, y: H * 0.5,
        tx: 0, ty: 0,
        r: rand(2, 4), color: pick(COLORS),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, kind: 'burst'
      });
    }
  }

  // ---------- 手势序列 ----------
  var counter = 0;
  var prevPinch = false;
  var phase = 'idle'; // idle | digit | reveal
  var revealTimer = null;

  function onGesture() {
    if (phase === 'reveal') return;
    counter++;
    if (counter === 1) {
      phase = 'digit';
      particles = [];
      formText(['1'], Math.min(W * 0.55, 260), H * 0.45, false);
    } else if (counter === 2) {
      particles = [];
      formText(['2'], Math.min(W * 0.55, 260), H * 0.45, false);
    } else if (counter === 3) {
      particles = [];
      formText(['3'], Math.min(W * 0.55, 260), H * 0.45, false);
      // 停留片刻后进入揭示
      revealTimer = setTimeout(startReveal, 1200);
    }
  }

  function startReveal() {
    phase = 'reveal';
    particles = [];
    spawnBurst();
    var fs = Math.max(30, Math.min(72, Math.floor(W / 6.2)));
    formText(['徐文静，', '今天你开心吗？'], fs, H * 0.42, true);
  }

  // 每 40ms 检测一次捏合边沿（false→true = 一次手势）
  setInterval(function () {
    var hs = window.__handState;
    var pinch = hs ? !!hs.pinch : false;
    if (pinch && !prevPinch) onGesture();
    prevPinch = pinch;
  }, 40);

  // ---------- 主循环 ----------
  function tick() {
    ctx.clearRect(0, 0, W, H);

    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];

      if (p.kind === 'burst') {
        p.x += p.vx; p.y += p.vy;
        p.vx *= 0.95; p.vy *= 0.95;
        p.life -= 0.018;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
      } else {
        var k = 0.06;
        p.x += (p.tx - p.x) * k + p.vx * 0.02;
        p.y += (p.ty - p.y) * k + p.vy * 0.02;
        p.vx *= 0.9; p.vy *= 0.9;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // 调试/重置
  window.__particleRevealReset = function () {
    particles = []; counter = 0; phase = 'idle'; prevPinch = false;
    if (revealTimer) { clearTimeout(revealTimer); revealTimer = null; }
  };
})();
