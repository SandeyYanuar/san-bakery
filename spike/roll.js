/* Percobaan: cinnamon roll 3D yang digerakkan scroll. Sekali pakai. */
(function () {
  'use strict';
  var T = THREE;
  var TAU = Math.PI * 2;

  // ---------- util ----------
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sstep(a, b, v) { var t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); }
  function easeOut(t) { t = clamp01(t); return 1 - Math.pow(1 - t, 3); }
  function easeInOut(t) { t = clamp01(t); return t * t * (3 - 2 * t); }
  function hash(x, y) { var s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
  function vnoise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
  }
  function lin(hex) { return new T.Color(hex).convertSRGBToLinear(); }

  // ---------- renderer ----------
  var canvas = document.getElementById('stage');
  var renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;

  var scene = new T.Scene();
  var camera = new T.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0.5, 9);
  camera.lookAt(0, 0, 0);

  // environment for soft reflections (studio-like, built in code)
  (function () {
    var env = new T.Scene();
    var g = new T.SphereGeometry(20, 32, 16);
    var col = [], p = g.attributes.position, top = lin('#fff4e2'), bot = lin('#8a6a48'), c = new T.Color();
    for (var i = 0; i < p.count; i++) { c.copy(bot).lerp(top, sstep(-0.4, 0.8, p.getY(i) / 20)); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    env.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
    var panel = new T.MeshBasicMaterial({ color: 0xffffff });
    var a = new T.Mesh(new T.BoxGeometry(10, 6, 0.2), panel); a.position.set(-6, 9, 8); a.lookAt(0, 0, 0); env.add(a);
    var b = new T.Mesh(new T.BoxGeometry(5, 8, 0.2), panel); b.position.set(12, 3, 2); b.lookAt(0, 0, 0); env.add(b);
    var pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.03).texture;
    pm.dispose();
  })();

  scene.add(new T.HemisphereLight(0xfff3e0, 0x5a3a1e, 0.3));
  var key = new T.DirectionalLight(0xfff1dc, 1.9); key.position.set(-3.5, 6, 5); scene.add(key);
  var rim = new T.DirectionalLight(0xffd9a8, 0.6); rim.position.set(5, 2, -4); scene.add(rim);

  // ---------- roll surface ----------
  var N = 3.15;                 // coils
  var PITCH = 1 / (N + 1);      // radial width of one coil
  var H = 0.82;                 // height
  var EXP = 2 / 3.4;            // superellipse roundness
  var NU = 150, NT = 240;       // grid: profile x angle

  function tailG(t) { return t < 0.9 ? t : 0.9 * (1 - sstep(0.9, 1, t)); }

  // returns point on the bare roll; out = [x,y,z, topness, coilBulge]
  function surf(phi, th, out) {
    var sn = Math.sin(phi), cs = Math.cos(phi);
    var rr = Math.pow(sn, EXP);
    var yy = (cs < 0 ? -1 : 1) * Math.pow(Math.abs(cs), EXP);
    var t = th / TAU;
    var Ro = PITCH * (N + tailG(t));
    Ro *= 1 - 0.07 * sstep(0, -1, yy);          // slightly narrower base
    var r = Ro * rr;
    var w = sstep(0.05, 0.75, yy);
    var s = r / PITCH - t;
    var ph = s - Math.floor(s);
    var b = Math.pow(Math.sin(Math.PI * ph), 0.5);
    var x = r * Math.cos(th), z = r * Math.sin(th);
    var y = (H / 2) * yy + w * (0.1 * b + 0.17 * Math.pow(1 - rr, 1.3) - 0.04);
    y += (vnoise(x * 5 + 3, z * 5 + 7) - 0.5) * 0.035 * w;
    var puff = 1 + 0.035 * Math.sin(yy * 3.1) * (1 - w);  // soft belly on the side
    out[0] = x * puff; out[1] = y; out[2] = z * puff; out[3] = w; out[4] = b; out[5] = yy; out[6] = Math.sin(Math.PI * ph);
    return out;
  }

  function gridIndex(rows) {
    var idx = [];
    for (var i = 0; i < rows - 1; i++) for (var j = 0; j < NT; j++) {
      var a = i * NT + j, b = i * NT + (j + 1) % NT, c = (i + 1) * NT + j, d = (i + 1) * NT + (j + 1) % NT;
      idx.push(a, b, c, b, d, c);   // outward-facing
    }
    return idx;
  }
  function phiAt(i) { return 0.002 + (Math.PI - 0.004) * (i / (NU - 1)); }

  var basePos = new Float32Array(NU * NT * 3), baseCol = new Float32Array(NU * NT * 3);
  var baseW = new Float32Array(NU * NT), baseB = new Float32Array(NU * NT);
  (function () {
    var o = [], cGroove = lin('#33110a'), cGold = lin('#a9591b'), cCrest = lin('#8f4513');
    var cSide = lin('#d6954a'), cBottom = lin('#96551f'), c = new T.Color(), c2 = new T.Color();
    for (var i = 0; i < NU; i++) for (var j = 0; j < NT; j++) {
      var k = i * NT + j; surf(phiAt(i), TAU * j / NT, o);
      basePos[k * 3] = o[0]; basePos[k * 3 + 1] = o[1]; basePos[k * 3 + 2] = o[2];
      baseW[k] = o[3]; baseB[k] = o[4];
      c.copy(cGroove).lerp(cGold, sstep(0.02, 0.5, o[6])).lerp(cCrest, sstep(0.75, 1, o[6]) * vnoise(o[0] * 3 + 2, o[2] * 3 + 9));
      c2.copy(cBottom).lerp(cSide, sstep(-1, -0.25, o[5]));
      c2.lerp(c, o[3]);
      var n = 0.88 + 0.24 * vnoise(o[0] * 9 + 11, o[2] * 9 + o[1] * 9);
      baseCol[k * 3] = c2.r * n; baseCol[k * 3 + 1] = c2.g * n; baseCol[k * 3 + 2] = c2.b * n;
    }
  })();

  var rollGeo = new T.BufferGeometry();
  rollGeo.setAttribute('position', new T.BufferAttribute(basePos, 3));
  rollGeo.setAttribute('color', new T.BufferAttribute(baseCol, 3));
  rollGeo.setIndex(gridIndex(NU));
  rollGeo.computeVertexNormals();
  var baseNor = rollGeo.attributes.normal.array;
  for (var pj = 0; pj < NT * 2; pj++) { baseNor[pj * 3] = 0; baseNor[pj * 3 + 1] = 1; baseNor[pj * 3 + 2] = 0; }   // tidy the pole
  var roll = new T.Mesh(rollGeo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, envMapIntensity: 0.75 }));

  // ---------- icing + caramel: thin shells that grow over the roll ----------
  var NL = Math.floor(NU * 0.72);   // rows covered by the shells (top + sides)
  function makeShell(mat) {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(NL * NT * 3), 3));
    g.setIndex(gridIndex(NL));
    var m = new T.Mesh(g, mat); m.frustumCulled = false; return m;
  }
  var icing = makeShell(new T.MeshPhysicalMaterial({ color: lin('#fff7ea'), roughness: 0.28, clearcoat: 0.5, clearcoatRoughness: 0.25, envMapIntensity: 0.9 }));
  var caramel = makeShell(new T.MeshPhysicalMaterial({ color: lin('#9c4a0b'), roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.75 }));
  var icingT = new Float32Array(NL * NT);

  function icingEdge(th, p) {
    var n = Math.max(0, Math.sin(2 * th + 0.5) * 0.6 + Math.sin(5 * th + 2.0) * 0.5 + Math.sin(9 * th) * 0.25);
    var drip = (0.035 + 0.2 * Math.pow(n, 1.5)) * sstep(0.4, 1, p);
    return Math.min(0.66, 0.335 * easeOut(p / 0.62) + drip);
  }
  function caramelEdge(th, p) {
    var n = Math.max(0, Math.sin(3 * th + 4.0) * 0.7 + Math.sin(7 * th + 1.0) * 0.4);
    return Math.min(0.6, 0.3 * easeOut(p / 0.7) + 0.2 * Math.pow(n, 1.5) * sstep(0.45, 1, p));
  }
  function updateShells(pI, pC) {
    var ip = icing.geometry.attributes.position.array, cp = caramel.geometry.attributes.position.array;
    var ca = Math.cos(0.5), sa = Math.sin(0.5);
    for (var j = 0; j < NT; j++) {
      var th = TAU * j / NT, eI = icingEdge(th, pI), eC = caramelEdge(th, pC);
      for (var i = 0; i < NL; i++) {
        var k = i * NT + j, k3 = k * 3, u = phiAt(i) / Math.PI;
        var fill = 0.8 + 0.6 * (1 - baseB[k]) * baseW[k];
        var tI = pI > 0 ? 0.05 * fill * Math.sqrt(clamp01((eI - u) / 0.05)) : 0;
        if (u > 0.4 && tI > 0) tI *= 0.75 + 0.6 * Math.exp(-Math.pow((eI - u - 0.035) / 0.03, 2));
        var oI = tI > 0 ? tI : -0.02;
        var x = basePos[k3], y = basePos[k3 + 1], z = basePos[k3 + 2];
        var nx = baseNor[k3], ny = baseNor[k3 + 1], nz = baseNor[k3 + 2];
        ip[k3] = x + nx * oI; ip[k3 + 1] = y + ny * oI; ip[k3 + 2] = z + nz * oI;

        var tC = 0;
        if (pC > 0) {
          var q = (x * ca + z * sa) / 0.36 + 0.28 * Math.sin((-x * sa + z * ca) * 2.6);
          var band = 1 - sstep(0.15, 0.3, Math.abs(q - Math.floor(q) - 0.5));
          var pool = 1 - sstep(0.07, 0.13, u);
          tC = 0.05 * Math.max(band, pool) * Math.sqrt(clamp01((eC - u) / 0.05));
        }
        var oC = tC > 0.002 ? Math.max(tI, 0) + tC : oI - 0.015;
        cp[k3] = x + nx * oC; cp[k3 + 1] = y + ny * oC; cp[k3 + 2] = z + nz * oC;
      }
    }
    icing.geometry.attributes.position.needsUpdate = true; icing.geometry.computeVertexNormals();
    caramel.geometry.attributes.position.needsUpdate = true; caramel.geometry.computeVertexNormals();
    icing.visible = pI > 0; caramel.visible = pC > 0;
  }

  // ---------- pecans ----------
  var pecanGeo = (function () {
    var g = new T.SphereGeometry(1, 28, 18), p = g.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      var ridge = 1 - 0.3 * Math.exp(-Math.pow(z / 0.22, 2)) + 0.1 * Math.cos(z * 13) * (1 - Math.abs(x));
      if (y > 0) y *= ridge;
      p.setXYZ(i, x * 0.2, y * 0.075, z * 0.115);
    }
    g.computeVertexNormals(); return g;
  })();
  var pecanMat = new T.MeshStandardMaterial({ color: lin('#7c4319'), roughness: 0.5, envMapIntensity: 0.8 });
  var pecans = [];
  [[0.08, 0.3], [0.36, 1.2], [0.4, 2.9], [0.34, 4.5], [0.62, 0.3], [0.66, 2.0], [0.6, 3.7], [0.68, 5.4]].forEach(function (d, i) {
    var m = new T.Mesh(pecanGeo, pecanMat);
    var land = new T.Vector3(d[0] * Math.cos(d[1]), H / 2 + 0.2 + 0.17 * Math.pow(1 - d[0], 1.3) - (d[0] > 0.6 ? 0.05 : 0), d[0] * Math.sin(d[1]));
    var rot = new T.Euler((hash(i, 1) - 0.5) * 0.7, hash(i, 2) * TAU, (hash(i, 3) - 0.5) * 0.7);
    pecans.push({ m: m, land: land, rot: rot, delay: i * 0.085, spin: (hash(i, 4) - 0.5) * 9 });
  });

  // ---------- crumbs ----------
  var crumbMat = new T.MeshStandardMaterial({ color: lin('#c98a45'), roughness: 0.8 });
  var crumbs = [];
  for (var ci = 0; ci < 12; ci++) {
    var cm = new T.Mesh(new T.IcosahedronGeometry(0.014 + hash(ci, 9) * 0.026, 1), crumbMat);
    crumbs.push({ m: cm, x: -1.5 + hash(ci, 5) * 1.0, y: -0.9 + hash(ci, 6) * 0.9, z: hash(ci, 7) * 0.8, s: hash(ci, 8) });
  }

  // ---------- streams ----------
  function makeStream(mat, r) {
    var g = new T.CylinderGeometry(r * 0.8, r * 1.25, 1, 14, 1, true); g.translate(0, 0.5, 0);
    var m = new T.Mesh(g, mat); m.visible = false; return m;
  }
  var icingStream = makeStream(icing.material, 0.06), caramelStream = makeStream(caramel.material, 0.035);

  // ---------- box ----------
  var box = new T.Group();
  (function () {
    var W = 2.85, D = 2.85, WH = 1.0, TH = 0.045;
    var dark = new T.MeshStandardMaterial({ color: lin('#1e1c1a'), roughness: 0.75, envMapIntensity: 0.5 });
    var cream = new T.MeshStandardMaterial({ color: lin('#f1e7d5'), roughness: 0.9, envMapIntensity: 0.4 });
    function wall(w, h, d, x, y, z, inner) {       // inner: index of the face that looks into the box
      var mats = [dark, dark, dark, dark, dark, dark]; mats[inner] = cream;
      var m = new T.Mesh(new T.BoxGeometry(w, h, d), mats); m.position.set(x, y, z); box.add(m); return m;
    }
    wall(W, TH, D, 0, 0, 0, 2);                                  // floor
    wall(TH, WH, D, -W / 2, WH / 2, 0, 0); wall(TH, WH, D, W / 2, WH / 2, 0, 1);
    wall(W, WH, TH, 0, WH / 2, -D / 2, 4); wall(W, WH * 0.8, TH, 0, WH * 0.4, D / 2, 5);
    var hinge = new T.Group(); hinge.position.set(0, WH, -D / 2); hinge.rotation.x = -(Math.PI / 2 + 0.38); box.add(hinge);
    var lg = new T.BoxGeometry(W, TH, D); lg.translate(0, 0, D / 2);
    hinge.add(new T.Mesh(lg, [dark, dark, dark, cream, dark, dark]));
    var gold = new T.MeshStandardMaterial({ color: lin('#c9a25a'), roughness: 0.35, metalness: 0.7 });
    var line = new T.Mesh(new T.BoxGeometry(W * 0.8, 0.012, 0.02), gold); line.position.set(0, WH * 0.4, D / 2 + TH / 2 + 0.006); box.add(line);

    var pg = new T.PlaneGeometry(3.3, 3.3, 30, 30); pg.rotateX(-Math.PI / 2);
    var pp = pg.attributes.position;
    for (var i = 0; i < pp.count; i++) {
      var x = pp.getX(i), z = pp.getZ(i), d = Math.max(Math.abs(x), Math.abs(z));
      var up = d > 1.3 ? (d - 1.3) * 2.4 : 0;
      var k = d > 1.3 ? 1.3 / d + (1 - 1.3 / d) * 0.35 : 1;       // fold the rim upward
      pp.setXYZ(i, x * k, 0.05 + up + (vnoise(x * 2.2 + 5, z * 2.2) - 0.5) * 0.1, z * k);
    }
    pg.computeVertexNormals();
    box.add(new T.Mesh(pg, new T.MeshStandardMaterial({ color: lin('#cfa672'), roughness: 0.85, side: T.DoubleSide, envMapIntensity: 0.4 })));
    box.rotation.y = 0.55;
  })();

  // ---------- soft shadow under the roll ----------
  var shadow = (function () {
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(12,7,3,.5)'); g.addColorStop(1, 'rgba(12,7,3,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    var m = new T.Mesh(new T.PlaneGeometry(2.6, 2.6), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; return m;
  })();

  // ---------- assemble ----------
  var rig = new T.Group(), spin = new T.Group();
  spin.add(roll, icing, caramel); pecans.forEach(function (p) { spin.add(p.m); });
  rig.add(spin, box); scene.add(rig, shadow, icingStream, caramelStream);
  crumbs.forEach(function (c) { scene.add(c.m); });

  // ---------- scroll state ----------
  var forced = /[?&]p=([\d.]+)/.exec(location.search);
  var target = 0, prog = 0, lastI = -1, lastC = -1, aspect = 1;
  var t0 = performance.now();
  function sectionH() { return window.innerHeight * 1.2; }
  function readScroll() { target = Math.min(3, Math.max(0, window.scrollY / sectionH())); }
  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false); aspect = w / h; camera.aspect = aspect; camera.updateProjectionMatrix();
  }
  if (!forced) window.addEventListener('scroll', readScroll, { passive: true });
  window.addEventListener('resize', function () { resize(); if (!forced) readScroll(); });
  resize();
  if (forced) { document.documentElement.style.marginTop = -parseFloat(forced[1]) * sectionH() + 'px'; target = prog = parseFloat(forced[1]); } else readScroll();

  var tmp = new T.Vector3(), topLocal = new T.Vector3(0, H / 2 + 0.22, 0);
  function key3(p, a, b, c, d) {   // piecewise value at p = 0,1,2,3
    if (p < 1) return lerp(a, b, easeInOut(p)); if (p < 2) return lerp(b, c, easeInOut(p - 1)); return lerp(c, d, easeInOut(p - 2));
  }

  function frame(now) {
    requestAnimationFrame(frame);
    var time = (now - t0) / 1000;
    prog += (target - prog) * 0.12; if (Math.abs(target - prog) < 0.0004) prog = target;
    var p = prog;
    var intro = forced ? 1 : easeOut(time / 1.5);

    var pI = clamp01((p - 0.42) / 0.75), pC = clamp01((p - 1.45) / 0.6), pP = clamp01((p - 1.9) / 0.55), pB = clamp01((p - 2.4) / 0.6);
    if (Math.abs(pI - lastI) > 0.0015 || Math.abs(pC - lastC) > 0.0015 || lastI < 0) { updateShells(pI, pC); lastI = pI; lastC = pC; }

    // pose
    var wide = aspect > 1.05;
    var halfH = Math.tan(Math.PI / 12) * 9, halfW = halfH * aspect;
    var sc = wide ? Math.min(1, halfW / 3.6) : Math.min(0.78, halfW / 1.5);
    var bx = wide ? halfW * 0.46 : 0, by = wide ? 0 : -halfH * 0.42;
    var bob = Math.sin(time * 1.1) * 0.05 * (1 - pB);
    rig.position.set(bx + key3(p, 0.1, 0, 0, -0.45) + (1 - intro) * halfW * 0.6,
                     by + key3(p, 0.35, -0.1, -0.15, -0.75) + bob + (1 - intro) * halfH * 1.3, 0);
    rig.rotation.x = key3(p, 1.02, 0.5, 0.52, 0.74);
    rig.rotation.z = key3(p, -0.12, 0.03, 0, 0) + (1 - intro) * 0.5;
    rig.scale.setScalar(sc * key3(p, 1, 1.02, 1.02, 0.66));
    spin.rotation.y = key3(p, 0.4, 2.3, 4.0, 4.6) + (1 - intro) * -2.2 + Math.sin(time * 0.5) * 0.06 * (1 - pB);
    rig.updateMatrixWorld(true);

    // streams land on the top centre of the roll
    spin.localToWorld(tmp.copy(topLocal));
    function stream(m, q, len) {
      var on = q > 0.001 && q < 0.86; m.visible = on; if (!on) return;
      var fall = clamp01(q / 0.07), thin = 1 - sstep(0.7, 0.86, q);
      var wob = 1 + 0.12 * Math.sin(time * 9);
      m.position.set(tmp.x + Math.sin(time * 5) * 0.012, tmp.y - 0.05 + len * (1 - fall), tmp.z);
      m.scale.set(sc * thin * wob, len, sc * thin * wob);
    }
    stream(icingStream, pI, 7); stream(caramelStream, pC, 7);

    // pecans drop straight down in world space, then ride the roll
    for (var i = 0; i < pecans.length; i++) {
      var pe = pecans[i], q = clamp01((pP - pe.delay) / 0.4), e = q * q;
      pe.m.visible = pP > 0 && q > 0;
      spin.localToWorld(tmp.copy(pe.land)); tmp.y += (1 - e) * 6.5; spin.worldToLocal(tmp);
      pe.m.position.copy(tmp);
      var settle = q >= 1 ? 0 : (1 - q);
      pe.m.rotation.set(pe.rot.x + settle * pe.spin, pe.rot.y + settle * pe.spin * 0.7, pe.rot.z + settle * pe.spin * 0.5);
    }

    // crumbs drift near the bare roll, gone once the icing arrives
    for (var c = 0; c < crumbs.length; c++) {
      var cr = crumbs[c], vis = intro * (1 - sstep(0.25, 0.7, p));
      cr.m.visible = vis > 0.01;
      cr.m.position.set(rig.position.x + cr.x * sc, rig.position.y + cr.y * sc - p * (0.6 + cr.s) + Math.sin(time * 0.8 + c) * 0.03, cr.z);
      cr.m.scale.setScalar(vis); cr.m.rotation.set(time * 0.3 + c, time * 0.2 * (cr.s + 0.5), c);
    }

    // box rises to meet the roll
    box.visible = pB > 0;
    box.position.y = -H / 2 - 0.1 - (1 - easeOut(pB)) * 9;
    box.rotation.y = 0.55 - spin.rotation.y * 0 + (1 - easeOut(pB)) * 0.8;

    shadow.position.set(rig.position.x, rig.position.y - 1.45 * sc - bob, 0);
    shadow.scale.setScalar(sc * (1 - bob * 1.5));
    shadow.material.opacity = intro * (1 - pB) * key3(p, 0.75, 0.6, 0.5, 0.5);

    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
})();
