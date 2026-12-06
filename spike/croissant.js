/* Percobaan: croissant foto yang berputar mengikuti scroll, disiram krim, lalu masuk kotak. Sekali pakai. */
(function () {
  'use strict';
  var M = window.GC_FRAMES, N = M.n;
  var canvas = document.getElementById('stage'), ctx = canvas.getContext('2d');
  var shadow = document.getElementById('shadow'), stream = document.getElementById('stream'), stream2 = document.getElementById('stream2');
  var boxBack = document.getElementById('boxBack'), boxFront = document.getElementById('boxFront');
  var BOX = { w: 754, h: 1002, cx: 0.5345, cy: 0.7291 };
  canvas.width = M.w; canvas.height = M.h;
  var frames = [], drawn = -1;
  for (var i = 0; i < N; i++) {
    var im = new Image();
    im.onload = function () { drawn = -1; };
    im.src = 'frames/c_' + ('00' + i).slice(-3) + '.webp';
    frames.push(im);
  }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { t = clamp01(t); return t * t * (3 - 2 * t); }
  function easeOut(t) { t = clamp01(t); return 1 - Math.pow(1 - t, 3); }
  function key(p, v) { var i = Math.min(v.length - 2, Math.floor(p)); return lerp(v[i], v[i + 1], ease(p - i)); }
  function ok(im) { return im.complete && im.naturalWidth; }

  var copies = document.querySelectorAll('.copy'), isM = false;
  var BG = [[242, 232, 216], [216, 184, 140], [27, 25, 23], [27, 25, 23]];
  function setMode(m) {
    isM = m; document.body.classList.toggle('m', m);
    if (!m) { for (var i = 0; i < copies.length; i++) { copies[i].style.opacity = ''; copies[i].style.visibility = ''; }
      document.body.style.backgroundColor = document.documentElement.style.backgroundColor = ''; }
  }
  var forced = /[?&]p=([\d.]+)/.exec(location.search);
  var target = 0, prog = 0, t0 = performance.now();
  function sectionH() { return window.innerHeight * 1.2; }
  function readScroll() { target = Math.min(3, Math.max(0, window.scrollY / sectionH())); }
  if (forced) { target = prog = parseFloat(forced[1]); document.documentElement.style.marginTop = -target * sectionH() + 'px'; }
  else { window.addEventListener('scroll', readScroll, { passive: true }); window.addEventListener('resize', readScroll); readScroll(); }

  function frame(now) {
    requestAnimationFrame(frame);
    var time = (now - t0) / 1000;
    prog += (target - prog) * 0.12; if (Math.abs(target - prog) < 0.0004) prog = target;
    var p = prog, intro = forced ? 1 : easeOut(time / 1.4);

    var f = Math.round(clamp01(p / 3) * (N - 1));
    if (!ok(frames[f])) { for (var k = f; k >= 0; k--) if (ok(frames[k])) { f = k; break; } }
    if (f !== drawn && ok(frames[f])) { ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(frames[f], 0, 0, canvas.width, canvas.height); drawn = f; }

    var vw = window.innerWidth, vh = window.innerHeight, wide = vw / vh > 1.05;
    if (wide === isM) setMode(!wide);
    if (isM) {
      for (var ci = 0; ci < copies.length; ci++) {
        var o = 1 - ease((Math.abs(p - ci) - 0.3) / 0.14);
        copies[ci].style.opacity = o; copies[ci].style.visibility = o > 0.01 ? 'visible' : 'hidden';
      }
      var bi = Math.min(2, Math.floor(p)), bt = ease((p - bi - 0.36) / 0.28), A = BG[bi], B = BG[bi + 1];
      document.body.style.backgroundColor = document.documentElement.style.backgroundColor =
        'rgb(' + Math.round(lerp(A[0], B[0], bt)) + ',' + Math.round(lerp(A[1], B[1], bt)) + ',' + Math.round(lerp(A[2], B[2], bt)) + ')';
    }
    var w = canvas.offsetWidth, h = w * canvas.height / canvas.width;

    // free-floating pose
    var cx = wide ? vw * key(p, [0.71, 0.70, 0.70, 0.70]) : vw * 0.5;
    var cy = wide ? vh * key(p, [0.50, 0.53, 0.52, 0.52]) : vh * 0.69;
    var sc = key(p, [1, 1.06, 1.12, 1.12]) * (wide ? 1 : 0.92);
    var rot = key(p, [-7, 2, -3, 0]);
    var pB = ease((p - 2.3) / 0.62);
    var bob = Math.sin(time * 1.15) * 9 * (1 - pB);

    // box pose
    var bh = Math.min(vh * (wide ? 0.8 : 0.47), 1002), bw = bh * BOX.w / BOX.h;
    if (!wide && bw > vw * 0.86) { bw = vw * 0.86; bh = bw * BOX.h / BOX.w; }
    var bLeft = (wide ? vw * 0.70 : vw * 0.5) - bw * BOX.cx, bTop = vh * 0.97 - bh;
    var rise = (1 - easeOut((p - 2.25) / 0.6)) * vh * 1.15;
    var showBox = p > 2.25;
    boxBack.style.visibility = boxFront.style.visibility = showBox ? 'visible' : 'hidden';
    if (showBox) {
      var tf = 'translate(' + bLeft + 'px,' + (bTop + rise) + 'px)';
      boxBack.style.width = boxFront.style.width = bw + 'px';
      boxBack.style.transform = boxFront.style.transform = tf;
    }
    var tx = bLeft + bw * BOX.cx, ty = bTop + bh * (BOX.cy - 0.065), ts = bw * 0.68 / w;
    cx = lerp(cx, tx, pB); cy = lerp(cy, ty, pB); sc = lerp(sc, ts, pB); rot = lerp(rot, -4, pB);

    cx += (1 - intro) * vw * 0.3; cy -= (1 - intro) * vh * 0.9; rot += (1 - intro) * 40;
    cy += bob;
    canvas.style.transform = 'translate(' + (cx - w / 2) + 'px,' + (cy - h / 2) + 'px) rotate(' + rot + 'deg) scale(' + sc + ')';

    var sy = lerp(cy - bob + h * sc * 0.5 + 34, cy + h * sc * 0.36, pB);
    shadow.style.transform = 'translate(' + (cx - w / 2) + 'px,' + (sy - 30) + 'px) scale(' + sc * lerp(0.8, 0.95, pB) * (1 - bob / 160) + ',' + lerp(1, 1.5, pB) + ')';
    shadow.style.opacity = intro * lerp(key(p, [0.9, 0.8, 0.35, 0.3]), 0.75, pB);

    // pour streams: cream, then caramel, each from above down to where it lands
    var pour = M.pour[f], r = rot * Math.PI / 180;
    function pourStream(el, px, py, q, qEnd, widthK, sway) {
      var on = q > 0.004 && q < qEnd; el.style.visibility = on ? 'visible' : 'hidden'; if (!on) return;
      var dx = (px - 0.5) * w * sc, dy = (py - 0.5) * h * sc;
      var ex = cx + dx * Math.cos(r) - dy * Math.sin(r), ey = cy + dx * Math.sin(r) + dy * Math.cos(r) + 6 * sc;
      var sw = Math.max(4, w * sc * widthK), thin = 1 - ease((q - (qEnd - 0.14)) / 0.14), fall = clamp01(q / 0.05);
      var st = wide ? 0 : Math.max(0, ey - vh * 0.3);
      el.style.width = sw + 'px'; el.style.height = Math.max(0, (ey - st) * fall) + 'px';
      el.style.transform = 'translate(' + (ex - sw / 2 + Math.sin(time * 6) * sway) + 'px,' + st + 'px) scaleX(' + thin * (1 + 0.1 * Math.sin(time * 9)) + ')';
    }
    pourStream(stream, pour[0], pour[1], pour[2], 0.84, 0.034, 1.2);
    pourStream(stream2, pour[3], pour[4], pour[5], 0.995, 0.016, 0.6);
  }
  requestAnimationFrame(frame);
})();
