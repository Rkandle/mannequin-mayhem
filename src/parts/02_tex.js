// ================= PROCEDURAL TEXTURES =================
function mkc(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}
function T(c, srgb = true, rep = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = MAX_ANISO;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function noiseFill(g, w, h, amt) {
  const d = g.getImageData(0, 0, w, h);
  for (let i = 0; i < d.data.length; i += 4) {
    const n = (Math.random() - 0.5) * amt;
    d.data[i] += n;
    d.data[i + 1] += n;
    d.data[i + 2] += n;
  }
  g.putImageData(d, 0, 0);
}
function stain(g, w, h, n, rmin, rmax, col, amin, amax) {
  for (let i = 0; i < n; i++) {
    const x = rand(0, w),
      y = rand(0, h),
      r = rand(rmin, rmax),
      a = rand(amin, amax);
    for (const ox of [-w, 0, w])
      for (const oy of [-h, 0, h]) {
        const cx = x + ox,
          cy = y + oy;
        if (cx + r < 0 || cx - r > w || cy + r < 0 || cy - r > h) continue;
        const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
        gr.addColorStop(0, `rgba(${col},${a})`);
        gr.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = gr;
        g.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
  }
}
function cracks(g, w, h, n, col, lw, len) {
  g.strokeStyle = col;
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    let x = rand(0, w),
      y = rand(0, h),
      a = rand(0, 6.28);
    g.lineWidth = lw * rand(0.6, 1.3);
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < len; k++) {
      a += rand(-0.6, 0.6);
      x += Math.cos(a) * rand(4, 12);
      y += Math.sin(a) * rand(4, 12);
      g.lineTo(x, y);
    }
    g.stroke();
  }
}
function normalMapFrom(hc, str) {
  const w = hc.width,
    h = hc.height,
    src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const [c, g] = mkc(w, h),
    out = g.createImageData(w, h),
    H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * str,
        dy = (H(x, y + 1) - H(x, y - 1)) * str;
      const l = Math.hypot(dx, dy, 1),
        i = (y * w + x) * 4;
      out.data[i] = ((-dx / l) * 0.5 + 0.5) * 255;
      out.data[i + 1] = ((dy / l) * 0.5 + 0.5) * 255;
      out.data[i + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      out.data[i + 3] = 255;
    }
  g.putImageData(out, 0, 0);
  return c;
}
// tiled floor: albedo + normal + roughness
function floorSet(o) {
  const S = o.size || 1024,
    N = o.tiles || 8,
    ts = S / N;
  const [c, g] = mkc(S, S),
    [hc, hg] = mkc(S, S),
    [rc, rg] = mkc(S, S);
  g.fillStyle = `rgb(${o.grout})`;
  g.fillRect(0, 0, S, S);
  hg.fillStyle = '#262626';
  hg.fillRect(0, 0, S, S);
  rg.fillStyle = 'rgb(200,200,200)';
  rg.fillRect(0, 0, S, S);
  for (let ty = 0; ty < N; ty++)
    for (let tx = 0; tx < N; tx++) {
      const t = rand(-o.vary, o.vary),
        b = o.base,
        x = tx * ts + 1.5,
        y = ty * ts + 1.5,
        w = ts - 3;
      g.fillStyle = `rgb(${(b[0] + t) | 0},${(b[1] + t) | 0},${(b[2] + t) | 0})`;
      g.fillRect(x, y, w, w);
      const hv = (190 + rand(-8, 8)) | 0;
      hg.fillStyle = `rgb(${hv},${hv},${hv})`;
      hg.fillRect(x, y, w, w);
      const rr = rand(80, 160) | 0;
      rg.fillStyle = `rgb(${rr},${rr},${rr})`;
      rg.fillRect(x, y, w, w);
      if (o.chips)
        for (let k = 0; k < (ts * ts) / 140; k++) {
          const cx = x + Math.random() * w,
            cy = y + Math.random() * w,
            cs = rand(0.8, 3.2),
            v = Math.random();
          g.fillStyle =
            v < 0.4
              ? `rgba(240,235,220,${rand(0.25, 0.6)})`
              : v < 0.75
                ? `rgba(55,50,46,${rand(0.2, 0.5)})`
                : `rgba(130,105,80,${rand(0.2, 0.5)})`;
          g.fillRect(cx, cy, cs, cs * rand(0.6, 1.3));
        }
      if (Math.random() < 0.08) {
        g.fillStyle = 'rgba(20,18,15,0.28)';
        g.fillRect(x, y, w, w);
      }
    }
  for (let i = 0; i <= N; i++) {
    g.strokeStyle = 'rgba(25,20,16,.4)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(i * ts, 0);
    g.lineTo(i * ts, S);
    g.moveTo(0, i * ts);
    g.lineTo(S, i * ts);
    g.stroke();
  }
  stain(g, S, S, 30, 40, 190, '55,42,70', 0.02, 0.06);
  stain(rg, S, S, 40, 40, 160, '20,20,20', 0.1, 0.3);
  cracks(g, S, S, 1, 'rgba(18,15,12,.5)', 1.2, 10);
  cracks(hg, S, S, 1, 'rgba(0,0,0,.6)', 1.6, 10);
  noiseFill(g, S, S, 16);
  noiseFill(hg, S, S, 22);
  noiseFill(rg, S, S, 40);
  return { map: T(c), normal: T(normalMapFrom(hc, 3.2), false), rough: T(rc, false) };
}
function wallSet(base, o = {}) {
  const S = 512,
    [c, g] = mkc(S, S),
    [hc, hg] = mkc(S, S),
    [rc, rg] = mkc(S, S);
  g.fillStyle = `rgb(${base})`;
  g.fillRect(0, 0, S, S);
  hg.fillStyle = '#909090';
  hg.fillRect(0, 0, S, S);
  rg.fillStyle = 'rgb(205,205,205)';
  rg.fillRect(0, 0, S, S);
  for (let i = 0; i < 90; i++) {
    const x = rand(0, S),
      len = rand(60, 330),
      w = rand(1.5, 7);
    const gr = g.createLinearGradient(0, 0, 0, len);
    gr.addColorStop(0, `rgba(30,26,20,${rand(0.05, 0.2)})`);
    gr.addColorStop(1, 'rgba(30,26,20,0)');
    g.fillStyle = gr;
    g.save();
    g.translate(x, rand(-40, S * 0.6));
    g.fillRect(0, 0, w, len);
    g.restore();
  }
  stain(g, S, S, 24, 25, 150, '45,36,60', 0.02, 0.07);
  for (let i = 0; i < 22; i++) {
    const x = rand(0, S),
      y = rand(0, S),
      r = rand(5, 30);
    g.fillStyle = `rgba(${o.peel || '190,184,170'},${rand(0.15, 0.45)})`;
    g.beginPath();
    g.ellipse(x, y, r, r * rand(0.4, 1), rand(0, 3), 0, 6.3);
    g.fill();
    hg.fillStyle = 'rgba(40,40,40,.5)';
    hg.beginPath();
    hg.ellipse(x, y, r, r * 0.7, 0, 0, 6.3);
    hg.fill();
  }

  noiseFill(g, S, S, 22);
  noiseFill(hg, S, S, 40);
  noiseFill(rg, S, S, 40);
  return { map: T(c), normal: T(normalMapFrom(hc, 2.2), false), rough: T(rc, false) };
}
let FLOOR_A, FLOOR_W, FLOOR_F, WALL_A, WALL_B, WALL_C, CONC, TEX_CEIL;
const TEX = {};
async function buildMallTextures() {
  await bootYield('Drawing mall textures', 6);
FLOOR_A = floorSet({
  size: 1024,
  tiles: 8,
  base: [126, 116, 146],
  vary: 12,
  grout: '86,70,104',
  chips: false,
});
FLOOR_W = floorSet({
  size: 512,
  tiles: 6,
  base: [106, 128, 142],
  vary: 10,
  grout: '60,80,100',
  chips: false,
});
FLOOR_F = floorSet({
  size: 512,
  tiles: 4,
  base: [160, 78, 120],
  vary: 16,
  grout: '90,40,80',
  chips: false,
});
await bootYield('Drawing floors', 12);
WALL_A = wallSet('168,150,192'),
  WALL_B = wallSet('112,150,170'),
  WALL_C = wallSet('176,124,156');
CONC = wallSet('104,104,100', { peel: '130,130,125' });
TEX_CEIL = (() => {
  const [c, g] = mkc(256, 256);
  g.fillStyle = '#9a9689';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      const t = rand(-6, 6);
      g.fillStyle = `rgb(${154 + t},${150 + t},${137 + t})`;
      g.fillRect(i * 128 + 2, j * 128 + 2, 124, 124);
      for (let k = 0; k < 160; k++) {
        g.fillStyle = `rgba(60,55,48,${rand(0.1, 0.3)})`;
        g.fillRect(i * 128 + rand(4, 120), j * 128 + rand(4, 120), 1.5, 1.5);
      }
    }
  g.strokeStyle = '#46433c';
  g.lineWidth = 4;
  g.strokeRect(0, 0, 256, 256);
  g.beginPath();
  g.moveTo(128, 0);
  g.lineTo(128, 256);
  g.moveTo(0, 128);
  g.lineTo(256, 128);
  g.stroke();
  stain(g, 256, 256, 6, 20, 80, '70,52,30', 0.12, 0.35);
  noiseFill(g, 256, 256, 18);
  return T(c);
})();
TEX.ceil = TEX_CEIL;
await bootYield('Drawing walls and ceilings', 22);
TEX.sky = (() => {
  const [c, g] = mkc(1024, 512);
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#05080f');
  gr.addColorStop(1, '#16212e');
  g.fillStyle = gr;
  g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(255,255,255,${Math.random() * 0.9})`;
    g.fillRect(Math.random() * 1024, Math.random() * 512, 1.5, 1.5);
  }
  stain(g, 1024, 512, 12, 60, 200, '90,110,140', 0.05, 0.12);
  return T(c, true, false);
})();
TEX.tread = (() => {
  const [c, g] = mkc(64, 64);
  g.fillStyle = '#5a5e62';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#2a2c2e';
  for (let x = 0; x < 64; x += 8) g.fillRect(x, 0, 3, 64);
  g.fillStyle = '#b0a25a';
  g.fillRect(0, 0, 64, 3);
  g.fillRect(0, 61, 64, 3);
  noiseFill(g, 64, 64, 30);
  return T(c);
})();
TEX.decal = (() => {
  const [c, g] = mkc(64, 64);
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  gr.addColorStop(0, 'rgba(15,12,10,.95)');
  gr.addColorStop(0.18, 'rgba(15,12,10,.9)');
  gr.addColorStop(0.22, 'rgba(190,184,168,.55)');
  gr.addColorStop(0.6, 'rgba(120,114,100,.18)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(20,16,12,.5)';
  g.lineWidth = 1;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.28 + rand(-0.3, 0.3);
    g.beginPath();
    g.moveTo(32 + Math.cos(a) * 7, 32 + Math.sin(a) * 7);
    g.lineTo(32 + Math.cos(a) * rand(14, 28), 32 + Math.sin(a) * rand(14, 28));
    g.stroke();
  }
  return T(c, true, false);
})();
TEX.puff = (() => {
  const [c, g] = mkc(64, 64);
  for (let i = 0; i < 9; i++) {
    const x = rand(20, 44),
      y = rand(20, 44),
      r = rand(10, 22);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,.28)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  }
  return T(c, true, false);
})();
TEX.dot = (() => {
  const [c, g] = mkc(32, 32);
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
  return T(c, true, false);
})();
TEX.fire = (() => {
  const [c, g] = mkc(128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,250,210,1)');
  gr.addColorStop(0.25, 'rgba(255,190,70,.95)');
  gr.addColorStop(0.55, 'rgba(220,90,20,.6)');
  gr.addColorStop(0.8, 'rgba(60,30,15,.28)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return T(c, true, false);
})();
TEX.shaft = (() => {
  const [c, g] = mkc(64, 128);
  const im = g.createImageData(64, 128);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 64; x++) {
      const u = Math.sin((Math.PI * (x + 0.5)) / 64),
        v = 1 - y / 128,
        a = Math.pow(u, 1.5) * (0.25 + 0.75 * Math.pow(v, 0.7)) * (1 - 0.5 * Math.pow(1 - v, 3));
      const i = (y * 64 + x) * 4;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = 255;
      im.data[i + 3] = a * 255;
    }
  g.putImageData(im, 0, 0);
  return T(c, true, false);
})();
TEX.flash = (() => {
  const [c, g] = mkc(128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,245,200,1)');
  gr.addColorStop(0.2, 'rgba(255,200,90,.95)');
  gr.addColorStop(0.6, 'rgba(255,120,30,.35)');
  gr.addColorStop(1, 'rgba(255,80,0,0)');
  g.fillStyle = gr;
  g.translate(64, 64);
  for (let i = 0; i < 6; i++) {
    g.rotate((Math.PI * 2) / 6 + rand(-0.1, 0.1));
    g.beginPath();
    g.moveTo(-7, 0);
    g.lineTo(0, -rand(46, 64));
    g.lineTo(7, 0);
    g.fill();
  }
  g.beginPath();
  g.arc(0, 0, 22, 0, Math.PI * 2);
  g.fill();
  return T(c, true, false);
})();
TEX.scuff = (() => {
  const [c, g] = mkc(128, 128);
  g.fillStyle = '#d6cfc2';
  g.fillRect(0, 0, 128, 128);
  stain(g, 128, 128, 14, 8, 40, '120,105,85', 0.08, 0.28);
  g.strokeStyle = 'rgba(90,80,70,.35)';
  g.lineWidth = 1;
  for (let i = 0; i < 40; i++) {
    const x = rand(0, 128),
      y = rand(0, 128);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + rand(-14, 14), y + rand(-14, 14));
    g.stroke();
  }
  noiseFill(g, 128, 128, 14);
  return T(c);
})();
TEX.paper = (() => {
  const [c, g] = mkc(32, 32);
  g.fillStyle = '#d8d4c6';
  g.fillRect(0, 0, 32, 32);
  g.fillStyle = '#555';
  for (let i = 0; i < 6; i++) g.fillRect(3, 4 + i * 4, rand(10, 24), 1.5);
  noiseFill(g, 32, 32, 20);
  return T(c, true, false);
})();
await bootYield('Drawing props and decals', 34);
TEX.carpet = (() => {
  const [c, g] = mkc(128, 128);
  g.fillStyle = '#4a4e52';
  g.fillRect(0, 0, 128, 128);
  noiseFill(g, 128, 128, 50);
  stain(g, 128, 128, 5, 15, 50, '20,18,16', 0.1, 0.3);
  return T(c);
})();

  await bootYield('Textures ready', 40);
}
await buildMallTextures();

// brushed / worn metal and wood for weapons
function scratchTex(base, amt) {
  const [c, g] = mkc(256, 256);
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 220; i++) {
    g.strokeStyle = `rgba(${Math.random() < 0.6 ? '200,200,205' : '10,10,10'},${rand(0.03, amt)})`;
    g.lineWidth = rand(0.4, 1.6);
    const x = rand(0, 256),
      y = rand(0, 256);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + rand(-70, 70), y + rand(-6, 6));
    g.stroke();
  }
  stain(g, 256, 256, 14, 10, 40, '160,160,165', 0.04, 0.12);
  noiseFill(g, 256, 256, 22);
  return T(c);
}
function woodTex(base, dark, rot) {
  const w = 256,
    h = 256,
    [c, g] = mkc(w, h);
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 110; i++) {
    g.strokeStyle = `rgba(${dark},${rand(0.06, 0.28)})`;
    g.lineWidth = rand(0.5, 2.8);
    const y0 = rand(0, h),
      ph = rand(0, 6);
    g.beginPath();
    g.moveTo(0, y0);
    for (let x = 0; x <= w; x += 16) g.lineTo(x, y0 + Math.sin(x * 0.03 + ph) * rand(2, 6));
    g.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const x = rand(20, 230),
      y = rand(20, 230);
    g.strokeStyle = `rgba(${dark},.3)`;
    for (let r = 3; r < 14; r += 3) {
      g.lineWidth = 1.2;
      g.beginPath();
      g.ellipse(x, y, r * 2, r, 0, 0, 6.3);
      g.stroke();
    }
  }
  stain(g, w, h, 8, 10, 40, '20,10,5', 0.05, 0.2);
  noiseFill(g, w, h, 16);
  const t = T(c);
  if (rot) {
    t.center.set(0.5, 0.5);
    t.rotation = Math.PI / 2;
  }
  return t;
}

// ----- storefront painting (faded, dim, dirty glass) -----
const MUTED = [
  '#7a6a55',
  '#566066',
  '#69705a',
  '#86745a',
  '#625058',
  '#707478',
  '#8e7f63',
  '#5d6d73',
];
const PAINT = [
  '#c56f9e',
  '#4fa3b8',
  '#d6a35c',
  '#7f6ad0',
  '#4fbf8c',
  '#e07a6a',
  '#6c8be0',
  '#c48fd0',
];
const pickM = () => pick(MUTED);
const INTERIOR = {
  arcade(g, x, y, w, h) {
    const n = 6,
      cw = (w - 28) / n - 12;
    for (let k = 0; k < n; k++) {
      const cx = x + 14 + (k * (w - 28)) / n;
      g.fillStyle = '#1b1c1f';
      g.fillRect(cx, y + 26, cw, h - 26);
      g.fillStyle = '#3a3d42';
      g.fillRect(cx, y + 26, cw, 12);
      g.fillStyle = ['#2c5a62', '#5a3a58', '#6a6030', '#2e5a3a'][k % 4];
      g.fillRect(cx + 8, y + 50, cw - 16, 44);
      g.fillStyle = '#26282b';
      g.fillRect(cx + 4, y + 104, cw - 8, 14);
    }
  },
  records(g, x, y, w, h) {
    for (let r = 0; r < 2; r++)
      for (let k = 0; k < 14; k++) {
        g.fillStyle = pick(['#7a3a32', '#35506a', '#8a7a3a', '#444', '#9a968a', '#3a5a48']);
        g.fillRect(x + 16 + (k * (w - 32)) / 14, y + 30 + r * 46, (w - 32) / 14 - 6, 38);
      }
    g.fillStyle = '#3a2c20';
    g.fillRect(x + 10, y + h - 50, w - 20, 50);
  },
  video(g, x, y, w, h) {
    for (let r = 0; r < 4; r++) {
      g.fillStyle = '#4a3a2a';
      g.fillRect(x + 10, y + 28 + r * 36 + 30, w - 20, 5);
      for (let px = x + 14; px < x + w - 20; px += 7) {
        g.fillStyle = pick(['#151515', '#7a2a24', '#8a7430', '#2a3a70', '#aaa59a', '#2a5a2c']);
        g.fillRect(px, y + 30 + r * 36, 5, 28);
      }
    }
  },
  clothes(g, x, y, w, h) {
    g.strokeStyle = '#6a6c70';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x + 20, y + 40);
    g.lineTo(x + w - 20, y + 40);
    g.stroke();
    for (let k = 0; k < 12; k++) {
      const cx = x + 40 + (k * (w - 80)) / 11;
      g.fillStyle = pick(MUTED);
      g.beginPath();
      g.moveTo(cx - 14, y + 46);
      g.lineTo(cx + 14, y + 46);
      g.lineTo(cx + 18, y + 100);
      g.lineTo(cx - 18, y + 100);
      g.fill();
    }
    g.fillStyle = '#b8b0a2';
    for (const fx of [0.12, 0.88]) {
      const cx = x + w * fx;
      g.beginPath();
      g.arc(cx, y + 70, 11, 0, 7);
      g.fill();
      g.fillRect(cx - 14, y + 82, 28, 56);
      g.fillRect(cx - 10, y + 138, 8, 40);
      g.fillRect(cx + 2, y + 138, 8, 40);
    }
  },
  food(g, x, y, w, h) {
    g.fillStyle = '#26221e';
    g.fillRect(x + 20, y + 18, w - 40, 70);
    g.fillStyle = '#a89868';
    g.font = 'bold 15px monospace';
    ['HOT DOG  1.25', 'PRETZEL  0.95', 'SLUSH    0.75', 'NACHOS   1.50'].forEach((t, k) =>
      g.fillText(t, x + 34 + (k % 2) * (w / 2 - 20), y + 42 + Math.floor(k / 2) * 22),
    );
    g.fillStyle = '#6a3c1c';
    g.fillRect(x + 10, y + h - 60, w - 20, 60);
  },
  toys(g, x, y, w, h) {
    for (let r = 0; r < 3; r++) {
      g.fillStyle = '#55555a';
      g.fillRect(x + 10, y + 70 + r * 48, w - 20, 5);
      for (let px = x + 16; px < x + w - 40; px += rand(24, 40)) {
        const bh = rand(18, 40);
        g.fillStyle = pick(MUTED);
        g.fillRect(px, y + 70 + r * 48 - bh, rand(16, 30), bh);
      }
    }
  },
  tech(g, x, y, w, h) {
    for (let k = 0; k < 5; k++) {
      const cx = x + 20 + (k * (w - 40)) / 5;
      g.fillStyle = '#8a8472';
      g.fillRect(cx, y + 50, 62, 52);
      g.fillStyle = '#1a2a22';
      g.fillRect(cx + 7, y + 56, 48, 36);
      g.fillStyle = '#4a6a52';
      for (let l = 0; l < 4; l++) g.fillRect(cx + 11, y + 61 + l * 8, rand(10, 40), 3);
      g.fillStyle = '#7a7462';
      g.fillRect(cx - 4, y + 106, 70, 14);
    }
    g.fillStyle = '#3a2e22';
    g.fillRect(x + 10, y + 120, w - 20, 8);
  },
};
function drawShop(t, idx, W, H) {
  const [c, g] = mkc(W, H);
  const paint = PAINT[idx % PAINT.length];
  g.fillStyle = paint;
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(0,0,0,.18)';
  g.fillRect(0, 54, W, 5);
  const wx = 22,
    wy = 66,
    ww = W - 44,
    wh = H - 66;
  const gr = g.createLinearGradient(0, wy, 0, H);
  gr.addColorStop(0, '#20262a');
  gr.addColorStop(1, '#0c0e10');
  g.fillStyle = gr;
  g.fillRect(wx, wy, ww, wh);
  g.save();
  g.beginPath();
  g.rect(wx, wy, ww, wh);
  g.clip();
  INTERIOR[t](g, wx, wy, ww, wh);
  g.fillStyle = 'rgba(6,8,10,.5)';
  g.fillRect(wx, wy, ww, wh);
  g.restore();
  const dx = W / 2 - 42;
  g.fillStyle = 'rgba(8,10,12,.5)';
  g.fillRect(dx, wy + 16, 84, wh - 16);
  g.strokeStyle = '#5a5e62';
  g.lineWidth = 4;
  g.strokeRect(dx, wy + 16, 84, wh - 16);
  g.fillStyle = '#8a8c8e';
  g.fillRect(dx + 70, wy + 90, 5, 34);
  if (idx % 5 === 2) {
    g.fillStyle = 'rgba(120,124,128,.9)';
    for (let k = 0; k < 9; k++) g.fillRect(wx, wy + k * 9, ww, 7);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(wx, wy, ww, 85);
  }
  g.strokeStyle = 'rgba(210,225,230,.07)';
  g.lineWidth = 22;
  for (let k = 0; k < 5; k++) {
    g.beginPath();
    g.moveTo(wx + k * 120, H);
    g.lineTo(wx + k * 120 + 90, wy);
    g.stroke();
  }
  g.strokeStyle = '#e8e4f4';
  g.lineWidth = 6;
  g.strokeRect(wx, wy, ww, wh);
  g.lineWidth = 3;
  for (const mx of [wx + ww * 0.22, wx + ww * 0.78]) {
    g.beginPath();
    g.moveTo(mx, wy);
    g.lineTo(mx, H);
    g.stroke();
  }
  if (idx % 3 === 0) {
    g.fillStyle = 'rgba(150,56,48,.8)';
    g.save();
    g.translate(wx + 60, wy + 40);
    g.rotate(-0.15);
    g.fillRect(-36, -14, 72, 28);
    g.fillStyle = 'rgba(230,226,214,.8)';
    g.font = 'bold 18px Arial Narrow, Arial';
    g.textAlign = 'center';
    g.fillText('SALE', 0, 6);
    g.restore();
  }
  if (idx % 7 === 4) {
    g.strokeStyle = 'rgba(235,240,240,.55)';
    g.lineWidth = 1;
    const cx = wx + ww * 0.7,
      cy = wy + wh * 0.4;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.28;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(a) * rand(20, 70), cy + Math.sin(a) * rand(20, 70));
      g.stroke();
    }
  }
  noiseFill(g, W, H, 12);
  return T(c, true, false);
}
const SIGNSTYLES = [
  { bg: '#170620', fg: '#ff4fb8' },
  { bg: '#04141f', fg: '#3ff0ff' },
  { bg: '#1a0c02', fg: '#ffbe3a' },
  { bg: '#0a1606', fg: '#8dff4a' },
  { bg: '#10062a', fg: '#b77bff' },
  { bg: '#1c0612', fg: '#ff6f8f' },
];
const FLICK_SIGNS = [];
function signMat(text, idx, mode) {
  // mode: 'on' | 'dead' | 'broken' | 'flicker'
  const st = SIGNSTYLES[idx % SIGNSTYLES.length],
    W = 512,
    H = 96,
    FONTS = [
      'bold {s}px "Arial Black", Impact, sans-serif',
      'italic bold {s}px Georgia, serif',
      'bold {s}px Impact, "Arial Narrow", sans-serif',
      'bold {s}px "Trebuchet MS", sans-serif',
    ];
  const paint = (lit) => {
    const [c, g] = mkc(W, H);
    const k = lit ? 1.0 : 0.62;
    const col = (hex) => {
      const n = parseInt(hex.slice(1), 16);
      return `rgb(${(((n >> 16) & 255) * k) | 0},${(((n >> 8) & 255) * k) | 0},${((n & 255) * k) | 0})`;
    };
    g.fillStyle = '#0d0e10';
    g.fillRect(0, 0, W, H);
    g.fillStyle = col(st.bg);
    g.fillRect(6, 6, W - 12, H - 12);
    if (lit) {
      g.shadowColor = col(st.fg);
      g.shadowBlur = 16;
    }
    g.strokeStyle = col(st.fg);
    g.lineWidth = 4;
    g.strokeRect(12, 12, W - 24, H - 24);
    let s = 56;
    const f = FONTS[idx % FONTS.length];
    g.font = f.replace('{s}', s);
    while (g.measureText(text).width > W - 70 && s > 18) {
      s -= 3;
      g.font = f.replace('{s}', s);
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = col(st.fg);
    g.fillText(text, W / 2, H / 2 + 2);
    if (lit) {
      g.shadowBlur = 0;
      g.fillStyle = 'rgba(255,255,255,.55)';
      g.fillText(text, W / 2, H / 2 + 2);
    }
    if (!lit) {
      stain(g, W, H, 10, 10, 50, '30,25,18', 0.15, 0.4);
      noiseFill(g, W, H, 24);
    } else if (mode === 'broken') {
      for (let i = 0; i < 3; i++) {
        g.fillStyle = 'rgba(0,0,0,.93)';
        g.fillRect(rand(10, W - 120), 8, rand(40, 130), H - 16);
      }
      stain(g, W, H, 6, 20, 70, '0,0,0', 0.3, 0.6);
    }
    return c;
  };
  const map = T(paint(false), true, false),
    em = T(paint(true), true, false);
  const m = new THREE.MeshStandardMaterial({
    map,
    roughness: 0.45,
    metalness: 0,
    emissive: 0xffffff,
    emissiveMap: em,
    emissiveIntensity: mode === 'dead' ? 0 : 1.7,
  });
  if (mode === 'flicker') FLICK_SIGNS.push(m);
  return m;
}
function menuTex(kind, title) {
  const W = 512,
    H = 192,
    [c, g] = mkc(W, H);
  const hdr = {
    pizza: '#b0302a',
    burger: '#c8892a',
    chinese: '#a02a28',
    pretzel: '#b07a30',
    juice: '#d0702a',
    cookie: '#7a4a2a',
    hotdog: '#a8302a',
    taco: '#4a8a3a',
  }[kind];
  g.fillStyle = '#17120e';
  g.fillRect(0, 0, W, H);
  g.fillStyle = hdr;
  g.fillRect(0, 0, W, 38);
  g.fillStyle = '#f3e9cf';
  g.font = 'bold 24px "Arial Narrow", Arial';
  g.textAlign = 'left';
  g.fillText(title, 14, 28);
  const items = {
    pizza: ['CHEESE SLICE 1.35', 'PEPPERONI 1.60', 'SUPREME 1.85', 'GARLIC KNOTS .75', 'SODA .80'],
    burger: ['BARON BURGER 2.45', 'DOUBLE 3.10', 'CHEESE FRIES 1.35', 'SHAKE 1.50', 'SODA .80'],
    chinese: ['COMBO #1 3.95', 'LO MEIN 2.95', 'EGG ROLL .85', 'FRIED RICE 1.95', 'TEA .60'],
    pretzel: ['SALTED 1.10', 'CINNAMON 1.25', 'CHEESE DIP .40', 'LEMONADE .90'],
    juice: ['ORANGE FIZZ 1.20', 'STRAWBERRY 1.35', 'BANANA 1.35', 'TROPICAL 1.50'],
    cookie: ['CHOC CHIP .75', 'OATMEAL .75', 'DOZEN 6.50', 'MILK .65'],
    hotdog: ['CHILI DOG 1.50', 'CLASSIC 1.15', 'CORN DOG 1.30', 'SLUSH .95'],
    taco: ['TACO 1.10', 'NACHOS 1.80', 'BURRITO 2.50', 'HORCHATA .90'],
  }[kind];
  g.fillStyle = '#e7d9a8';
  g.font = 'bold 21px "Courier New", monospace';
  items.forEach((t, i) => g.fillText(t, 18 + (i % 2) * 250, 72 + Math.floor(i / 2) * 36));
  g.strokeStyle = '#6a5a3a';
  g.lineWidth = 3;
  g.strokeRect(2, 2, W - 4, H - 4);
  stain(g, W, H, 6, 20, 70, '0,0,0', 0.15, 0.4);
  noiseFill(g, W, H, 14);
  return T(c, true, false);
}
