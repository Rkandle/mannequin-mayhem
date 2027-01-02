// ================= INTRO CINEMATIC: rendered live in the engine (no video). ~46 s, skippable, letterboxed, film grain =================
// Shot list (all camera moves are code-driven, lights/signs/mannequins are the real game objects):
//  S1  0.4- 8.2  closing time: low lateral dolly past the lit shop windows, focus pull, mall muzak
//  S2  8.2-12.6  tilt up to the ceiling lights while the PA chime + announcement play (synthesised)           --match cut on the light panels-->
//  S3 12.6-21.2  crane up through the three-storey atrium; sections of the mall lose power east -> west, neon tubes flicker out, main breaker
//  S4 21.2-27.6  emergency lighting; shop-window mannequins twitch, one turns to look at the lens (rack focus), the whole row steps down together
//  S5 27.6-31.9  tease: the giant display model standing in the food court, in silhouette, at his in-game size
//  S6 31.9-38.3  the hall: heads turn, figures step toward us, riser
//  S7 38.3-46.0  power surge, TITLE SLAM + bass hit, glide into the player's start view (letterbox retracts, control handed over)
const INTRO = {
  on: false,
  t: 0,
  dur: 46,
  actors: [],
  hero: null,
  signs: [],
  mats: [],
  fixLit: null,
  hemi: null,
  base: null,
  zone: -1,
  key: '',
  skipping: false,
  last: -1,
  music: false,
  boss: null,
  dof: true,
  post: null,
  slam: false,
  out: false,
};
const IZ = [
  [13.4, 90],
  [14.8, 40],
  [16.2, -10],
  [17.6, -55],
  [19.0, -1e9],
]; // [time, x0]: zone k = everything east of x0 that is still lit
const IGP = [0.8, 0.62, 0.46, 0.32, 0.2],
  I_BRK = 20.2,
  I_EM = 20.7,
  I_SURGE = 38.3,
  I_END = 46;
const ssm = (u) => {
    u = clamp(u, 0, 1);
    return u * u * (3 - 2 * u);
  },
  lin = (a, b, u) => a + (b - a) * u;
const iwrap = (d) => ((d + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
const HALL = [
  // hall figures: x, z, pose, head-turn start, step start (0 = stays), step distance
  [-84, 4.4, 1, 32.8, 0, 0],
  [-78.5, -4.6, 2, 33.4, 0, 0],
  [-73, 5.4, 0, 32.4, 35.4, 1.7],
  [-63, 4.6, 3, 33.6, 0, 0],
  [-61, -4.2, 0, 32.6, 36.0, 1.9],
  [-57.5, 3.2, 2, 34.2, 0, 0],
  [-56, -5.4, 1, 33.2, 0, 0],
  [-50.5, 5.0, 0, 34.6, 36.2, 1.6],
  [-48.5, -3.8, 3, 33.8, 0, 0],
];
const HERO_HALL = [-53.0, 1.3],
  WROW = [-98, -90, -82, -74, -66, -58, -50, -42],
  WZ_ROW = 25.5; // storefront-window displays (the level's own DISPLAY spots)
const ICAP = [
  [0.9, 5.4, 'Starlight Galleria', 'Saturday  \u00b7  7:58 PM'],
  [9.5, 11.0, 'Attention shoppers', ''],
  [11.0, 12.6, 'The mall is now closed', ''],
  [12.6, 14.5, 'Please make your way to the nearest exit', ''],
];
const ICARD = [
  [14.9, 18.7, "THE MALL CLOSED AT 8 O'CLOCK"],
  [32.4, 36.8, 'THEY CAME ALIVE AT MIDNIGHT'],
];
function introFree(x, z) {
  for (const dz of [0, 1, -1, 2, -2, 3, -3]) {
    const zz = z + dz;
    if (!blocked(x, zz, 0, 1.9, 0.5)) return zz;
  }
  return z;
}
function introCollect() {
  INTRO.signs.length = 0;
  INTRO.mats.length = 0;
  const signSet = new Set(SIGN_MESHES),
    skip = new Set([...flickMeshes, ...FLICK_SIGNS]),
    seen = new Set(),
    v = new V3();
  scene.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
    const m = o.material;
    if (signSet.has(o)) {
      if (m.emissiveIntensity > 0) {
        const c = m.clone();
        o.getWorldPosition(v);
        const x = v.x,
          j = (Math.abs(Math.sin(x * 12.9898 + v.z * 78.233)) * 43758.5453) % 1;
        let k = 0;
        while (k < IZ.length - 1 && !(x > IZ[k][1])) k++;
        INTRO.signs.push({ o, orig: m, mat: c, base: m.emissiveIntensity, k, j });
        o.material = c;
      }
      return;
    }
    if (seen.has(m) || skip.has(m) || m === hitMat || !o.visible) return;
    seen.add(m);
    if (m.isMeshStandardMaterial && m.emissiveIntensity > 0.05)
      INTRO.mats.push({ m, std: true, base: m.emissiveIntensity });
    else if (m.isMeshBasicMaterial && m.color)
      INTRO.mats.push({ m, std: false, base: m.color.clone() });
  });
  const h = scene.children.find((o) => o.isHemisphereLight);
  INTRO.hemi = h;
  INTRO.base = {
    hemi: h ? h.intensity : 1,
    moon: LIGHTS.moon.intensity,
    hc: h ? h.color.clone() : null,
    hg: h ? h.groundColor.clone() : null,
  };
  INTRO.fixLit = FIX.map((f) => f.lit);
  INTRO.zone = -1;
  const u = matFinal.uniforms;
  INTRO.post = { ca: u.uCA.value, vig: u.uVig.value, grain: u.uGrain.value, exp: u.uExp.value };
}
function introRestore() {
  for (const s of INTRO.signs) {
    s.o.material = s.orig;
    s.mat.dispose();
  }
  INTRO.signs.length = 0;
  for (const r of INTRO.mats) {
    if (r.std) r.m.emissiveIntensity = r.base;
    else r.m.color.copy(r.base);
  }
  INTRO.mats.length = 0;
  LIGHTS.power = 1;
  if (INTRO.hemi && INTRO.base) {
    INTRO.hemi.intensity = INTRO.base.hemi;
    INTRO.hemi.color.copy(INTRO.base.hc);
    INTRO.hemi.groundColor.copy(INTRO.base.hg);
    LIGHTS.moon.intensity = INTRO.base.moon;
  }
  if (INTRO.fixLit)
    FIX.forEach((f, i) => {
      f.lit = INTRO.fixLit[i];
    });
  INTRO.fixLit = null;
  if (INTRO.post) {
    const u = matFinal.uniforms;
    u.uCA.value = INTRO.post.ca;
    u.uVig.value = INTRO.post.vig;
    u.uGrain.value = INTRO.post.grain;
    u.uExp.value = INTRO.post.exp;
    INTRO.post = null;
  }
  if (INTRO.boss) {
    scene.remove(INTRO.boss.root);
    INTRO.boss = null;
  }
  if (INTRO.glow) {
    scene.remove(INTRO.glow);
    INTRO.glow.material.map.dispose();
    INTRO.glow.material.dispose();
    INTRO.glow.geometry.dispose();
    INTRO.glow = null;
  }
  const d = $('iDof');
  d.classList.remove('on');
  const T = $('iTitle');
  T.classList.remove('slam');
  INTRO.slam = false;
  INTRO.out = false;
  $('intro').classList.remove('out');
}
function introPower(t) {
  if (t >= I_SURGE) {
    const u = ssm((t - I_SURGE) / 1.4);
    let p = 0.06 + 0.94 * u;
    if (t < I_SURGE + 0.9) p *= Math.sin(t * 95) > 0.55 ? 0.45 : 1;
    return p;
  }
  const L = [1, ...IGP, 0.06],
    T = [...IZ.map((z) => z[0]), I_BRK];
  let p = 1;
  for (let i = 0; i < T.length; i++)
    if (t >= T[i])
      p = L[i] + (L[i + 1] - L[i]) * ssm((t - T[i]) / (i === T.length - 1 ? 0.45 : 0.5));
  return p;
}
function introSignF(s, t) {
  if (t >= I_SURGE) {
    const a = t - I_SURGE - s.j * 0.7;
    return a < 0 ? 0 : a < 0.5 ? (Math.sin(a * 70) > 0 ? 1 : 0.15) : 1;
  }
  const off = IZ[s.k][0] + s.j * 0.45;
  if (t < off - 0.4) return 1;
  if (t < off) return Math.sin((t - off) * 60) > 0 ? 1 : 0.15;
  return 0;
}
const RED = new THREE.Color(0xff2433),
  _gc = new THREE.Color();
function introEmergency(t) {
  return t < I_EM ? 0 : t < I_SURGE ? ssm((t - I_EM) / 1.3) : 1 - ssm((t - I_SURGE) / 0.6);
}
function introApplyLight(t) {
  const p = introPower(t),
    em = introEmergency(t),
    beacon = 0.75 + 0.25 * Math.sin(t * 2.6);
  LIGHTS.power = p;
  for (const s of INTRO.signs) {
    let f = introSignF(s, t),
      red = em > 0 && s.j < 0.3;
    if (red && f === 0) {
      f = em * 0.55 * (0.6 + 0.4 * Math.sin(t * 2.2 + s.j * 20));
      s.mat.emissive.setHex(0xff2030);
    } else s.mat.emissive.copy(s.orig.emissive);
    s.mat.emissiveIntensity = s.base * f;
  }
  for (const r of INTRO.mats) {
    if (r.std) r.m.emissiveIntensity = r.base * p;
    else r.m.color.copy(r.base).multiplyScalar(p);
  }
  if (INTRO.hemi) {
    INTRO.hemi.intensity = INTRO.base.hemi * (0.1 + 0.9 * p + 0.5 * em * beacon);
    INTRO.hemi.color.copy(INTRO.base.hc).lerp(RED, 0.8 * em);
    INTRO.hemi.groundColor.copy(INTRO.base.hg).lerp(_gc.setHex(0x3a0610), 0.8 * em);
  }
  LIGHTS.moon.intensity = INTRO.base.moon * (0.08 + 0.92 * p);
  if (t < I_SURGE)
    for (let k = INTRO.zone + 1; k < IZ.length; k++) {
      if (t < IZ[k][0]) break;
      INTRO.zone = k;
      const x0 = IZ[k][1];
      for (const f of FIX) if (f.x > x0) f.lit = false;
    }
  else if (INTRO.fixLit && t >= I_SURGE + 0.2) {
    FIX.forEach((f, i) => {
      f.lit = INTRO.fixLit[i];
    });
  }
}
function introMake(x, z, pose, facing, exact) {
  if (!exact) z = introFree(x, z);
  const e = spawnEnemy(false, [x, 0, z]);
  if (!e) return null;
  e.pos.set(x, 0, z);
  e.state = 'frozen';
  e.wakeTimer = 1e9;
  e.wakeDist = 0;
  e.facing = facing;
  e.pose(pose);
  e.sync();
  return e;
}
function introActors() {
  INTRO.actors.length = 0;
  INTRO.hero = null;
  const add = (e, o) => {
    if (!e) return null;
    const P = e.P;
    e.setEmissive(0.02);
    const a = Object.assign(
      {
        e,
        x0: e.pos.x,
        z0: e.pos.z,
        f0: e.facing,
        h0: o.h0 != null ? o.h0 : P.head.rotation.y,
        tt: 0,
        td: 2.6,
        ts: 0,
        sd: 0,
        dx: 0,
        dz: 0,
        sdur: 2.8,
        faceCam: false,
        bodyT: 0,
        bodyD: 1.6,
        tw: 0,
        hero: false,
        rEl0: P.rEl.rotation.x,
        lEl0: P.lEl.rotation.x,
        ph: 0,
      },
      o,
    );
    INTRO.actors.push(a);
    return a;
  };
  for (const [x, z, pose, tt, ts, sd] of HALL)
    add(introMake(x, z, pose, (z > 0 ? Math.PI : 0) + (((x * 7) % 5) - 2) * 0.12), {
      tt,
      ts,
      sd,
      faceCam: true,
      dx: 0,
      dz: 0,
      h0: clamp((((x * 13) % 7) - 3) * 0.2, -0.6, 0.6),
    });
  const he = add(introMake(HERO_HALL[0], HERO_HALL[1], 0, Math.PI * 0.9), {
    tt: 34.2,
    td: 3.6,
    bodyT: 36.3,
    bodyD: 1.7,
    hero: true,
    kind: 'hall',
    h0: -0.75,
  });
  if (he) INTRO.hero = he;
  WROW.forEach((x, i) => {
    const hero = i === 4;
    add(introMake(x, WZ_ROW, [0, 1, 2, 3][(i * 3 + 1) % 4], Math.PI, true), {
      h0: hero ? -1.0 : i % 2 ? 0.7 : -0.6,
      tw: hero ? 0 : 22.0 + (i % 3) * 0.28,
      tt: hero ? 24.6 : 25.0 + (i % 4) * 0.1,
      td: hero ? 2.7 : 3.4,
      ts: hero ? 0 : 26.0,
      sd: 0.85,
      dx: 0,
      dz: -1,
      sdur: 1.35,
      hero: false,
      win: true,
      winHero: hero,
    });
  });
  const b = new Boss(BOSS.X, BOSS.Z);
  b.skinMat.color.setHex(0x0a0710);
  b.skinMat.envMapIntensity = 0.12;
  b.mats[1].color.setHex(0x0b0912);
  b.mats[1].envMapIntensity = 0.2;
  b.mats[1].roughness = 0.5;
  b.root.visible = false;
  INTRO.boss = b;
  b.setEmissive = function (v) {
    for (const m of this.mats)
      if (m === this.skinMat || m === this.mats[1])
        m.emissive.setRGB(0.05 + v, 0.02 + v * 0.4, 0.09 + v * 0.8);
  };
  b.mats[1].emissive.setRGB(0.05, 0.02, 0.09);
  b.skinMat.emissive.setRGB(0.05, 0.02, 0.09);
  {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d'),
      gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.25, 'rgba(255,80,190,.75)');
    gr.addColorStop(0.6, 'rgba(110,60,255,.28)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    const tx = new THREE.CanvasTexture(c),
      gl = new THREE.Mesh(
        new THREE.PlaneGeometry(34, 20),
        new THREE.MeshBasicMaterial({
          map: tx,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
        }),
      );
    gl.position.set(BOSS.X + 9, 5.2, BOSS.Z);
    gl.rotation.y = -Math.PI / 2;
    gl.visible = false;
    scene.add(gl);
    INTRO.glow = gl;
  }
  b.nb = [b.neon.emissiveIntensity, b.neon2.emissiveIntensity];
}
function introActor(a, t, cx, cz) {
  const e = a.e,
    P = e.P;
  let f = a.f0,
    px = a.x0,
    pz = a.z0,
    walking = 0;
  const toCam = () => Math.atan2(cx - px, cz - pz);
  if (a.ts && t >= a.ts) {
    const u = clamp((t - a.ts) / a.sdur, 0, 1),
      s = ssm(u);
    if (a.faceCam) {
      f = a.f0 + iwrap(toCam() - a.f0) * ssm(u * 1.7);
      const d = Math.hypot(cx - a.x0, cz - a.z0) || 1;
      px = a.x0 + ((cx - a.x0) / d) * a.sd * s;
      pz = a.z0 + ((cz - a.z0) / d) * a.sd * s;
    } else {
      px = a.x0 + a.dx * a.sd * s;
      pz = a.z0 + a.dz * a.sd * s;
    }
    walking = u > 0 && u < 1 ? u : 0;
    a.ph = (u * a.sd) / 0.42;
  } else if (a.bodyT && t >= a.bodyT)
    f = a.f0 + iwrap(toCam() - a.f0) * ssm((t - a.bodyT) / a.bodyD);
  e.pos.set(px, 0, pz);
  e.facing = f;
  const hu = ssm((t - a.tt) / a.td);
  let ang = clamp(iwrap(Math.atan2(cx - px, cz - pz) - f), -1.35, 1.35);
  P.head.rotation.y = a.h0 + (ang - a.h0) * hu;
  P.head.rotation.x = -0.1 * hu;
  P.head.rotation.z = 0.13 * hu * (a.hero || a.winHero ? 1.3 : 1);
  if (a.ts && t >= a.ts && (a.faceCam || a.win)) {
    const sw = walking ? Math.sin(a.ph * Math.PI) : 0;
    P.lHip.rotation.x = -sw * 0.55;
    P.rHip.rotation.x = sw * 0.55;
    P.lKn.rotation.x = Math.max(0, sw) * 0.8;
    P.rKn.rotation.x = Math.max(0, -sw) * 0.8;
    P.lSh.rotation.set(sw * 0.3, 0, -0.1);
    P.rSh.rotation.set(-sw * 0.3, 0, 0.1);
    P.lEl.rotation.x = -0.15;
    P.rEl.rotation.x = -0.15;
    P.torso.rotation.x = 0.05;
    P.hips.position.y = 0.98 - Math.abs(sw) * 0.03;
    if (!walking && t > a.ts + a.sdur) {
      P.lHip.rotation.x = P.rHip.rotation.x = P.lKn.rotation.x = P.rKn.rotation.x = 0;
      P.lSh.rotation.set(0, 0, -0.1);
      P.rSh.rotation.set(0, 0, 0.1);
      P.lEl.rotation.x = -0.1;
      P.rEl.rotation.x = -0.1;
      P.hips.position.y = 0.98;
    }
  } else if (a.tw) {
    // fingers/forearms twitch: a few quick, uneven flicks
    let k = 0,
      k2 = 0;
    for (const [ev, w] of [
      [0, 1],
      [0.42, 0.8],
      [0.56, 0.6],
      [1.1, 1],
      [1.28, 0.7],
    ]) {
      const d = t - (a.tw + ev + (a.x0 % 3) * 0.07);
      if (d > 0 && d < 0.16) {
        const s = Math.sin((d / 0.16) * Math.PI) * w;
        if (ev < 1) k = Math.max(k, s);
        else k2 = Math.max(k2, s);
      }
    }
    P.rEl.rotation.x = a.rEl0 - 0.32 * k;
    P.lEl.rotation.x = a.lEl0 - 0.26 * k2;
    P.rSh.rotation.z += 0;
  }
  const surge = t >= I_SURGE ? Math.max(0, 1 - (t - I_SURGE) / 2.4) : 0;
  e.setEmissive(0.02 + 0.1 * hu * (a.hero || a.winHero ? 1.5 : 1) + (a.hero ? 0.3 : 0.12) * surge);
  e.sync();
}
function introBoss(t, cx, cz) {
  const b = INTRO.boss;
  if (!b) return;
  const vis = t >= 27.2 && t < 32.2;
  b.root.visible = vis;
  if (INTRO.glow) {
    INTRO.glow.visible = vis;
    INTRO.glow.material.opacity = 0.34 + 0.12 * Math.sin(t * 2.1);
  }
  if (!vis) return;
  const hu = ssm((t - 29.0) / 2.0),
    ang = clamp(iwrap(Math.atan2(cx - BOSS.X, cz - BOSS.Z) - b.facing), -1.2, 1.2);
  b.P.head.rotation.y = ang * hu;
  b.P.head.rotation.x = -0.05 * hu;
  const fl = t > 30.6 ? Math.exp(-(t - 30.6) * 2.2) : 0,
    pulse = 0.7 + 0.3 * Math.sin(t * 3.3);
  b.neon.emissiveIntensity = b.nb[0] * (0.35 + 0.4 * pulse * hu) + fl * 2.2;
  b.neon2.emissiveIntensity = b.nb[1] * (0.3 + 0.5 * hu) + fl * 3;
  b.sync();
}
function introCamera(t) {
  let x,
    y,
    z,
    yaw,
    pitch,
    fov,
    roll = 0,
    sh = 0.0035;
  const aim = (tx, ty, tz) => {
    yaw = Math.atan2(-(tx - x), -(tz - z));
    pitch = Math.atan2(ty - y, Math.hypot(tx - x, tz - z));
  };
  if (t < 8.2) {
    const u = clamp((t - 0.4) / 7.8, 0, 1),
      e = ssm(u) * 0.3 + u * 0.7;
    x = lin(-101, -82, e);
    z = 10;
    y = lin(1.0, 1.28, u);
    yaw = Math.PI + lin(0.36, 0.2, ssm(u));
    pitch = lin(-0.005, 0.035, u);
    fov = lin(46, 40, u);
  } else if (t < 12.6) {
    const u = clamp((t - 8.2) / 4.4, 0, 1),
      e = ssm(u);
    x = lin(-81, -77, u);
    z = -1;
    y = lin(1.3, 1.1, e);
    yaw = Math.PI / 2 + lin(0.15, 0, e);
    pitch = lin(0.1, 0.78, ssm(clamp(u * 1.05, 0, 1)));
    fov = lin(54, 50, u);
    roll = lin(0, 0.02, e);
  } else if (t < 21.2) {
    const u = clamp((t - 12.6) / 8.6, 0, 1),
      e = ssm(u);
    x = lin(86, 90, u);
    z = lin(6, 0.5, e);
    y = lin(0.45, 12.4, e);
    yaw = Math.PI / 2 + Math.sin(u * Math.PI) * 0.14;
    pitch = lin(0.8, -0.14, ssm(clamp(u * 1.12, 0, 1)));
    fov = lin(55, 60, u);
    roll = lin(0.02, 0, ssm(u * 2));
  } else if (t < 27.6) {
    const u = clamp((t - 21.2) / 6.4, 0, 1),
      e = ssm(u);
    x = lin(-72, -67.5, u);
    z = lin(10, 17.5, e);
    y = 1.42 + Math.sin(t * 0.9) * 0.01;
    aim(-66 + lin(-1.5, 0, e), 1.25, WZ_ROW);
    fov = lin(50, 30, e);
  } else if (t < 31.9) {
    const u = clamp((t - 27.6) / 4.3, 0, 1);
    x = lin(92, 100, u);
    z = -10.5;
    y = lin(0.55, 0.8, u);
    aim(BOSS.X, lin(2.6, 3.4, u), BOSS.Z);
    fov = lin(46, 40, u);
    roll = 0.035;
    sh = 0.012;
  } else if (t < I_SURGE) {
    const u = clamp((t - 31.9) / 6.4, 0, 1),
      e = ssm(u) * 0.45 + u * 0.55;
    // same straight dolly and the same start/end points and timing, but it eases down to a slower, steady glide
    // before reaching the map kiosk at (-68, 0) and stays slow through it, so the pass-through reads naturally
    x = lin(-84, -67, e) + (introDollyKioskX(t) - lin(-84, -67, e)) * ssm((t - 31.9) / 1.2);
    z = 0.3;
    y = 1.52 + Math.sin(x * 2.3) * 0.022 * (1 - u);
    yaw = -Math.PI / 2 + Math.sin(t * 0.37) * 0.035 + 0.06 * ssm((t - 33) / 4);
    pitch = -0.015 + Math.sin(t * 0.29) * 0.012;
    fov = lin(60, 67, u);
  } else {
    const u = clamp((t - I_SURGE) / (I_END - I_SURGE), 0, 1),
      e = ssm(u);
    x = lin(-67, START[0], e);
    z = lin(0.3, START[2], e);
    y = lin(1.52, START[1] + EYE, e);
    yaw = -Math.PI / 2;
    pitch = lin(-0.015, 0, e);
    fov = lin(67, 75, e);
    sh = 0.004 * (1 - e);
  }
  // impact shakes: zone relays, main breaker, boss tease, sting
  for (let k = 0; k < IZ.length; k++) {
    const d = t - IZ[k][0];
    if (d > 0 && d < 0.4) sh += 0.012 * (1 - d / 0.4);
  }
  let d = t - I_BRK;
  if (d > 0 && d < 0.8) sh += 0.045 * (1 - d / 0.8);
  d = t - I_SURGE;
  if (d > 0 && d < 0.9) sh += 0.07 * (1 - d / 0.9);
  d = t - 27.6;
  if (d > 0 && d < 0.5) sh += 0.03 * (1 - d / 0.5);
  if (t >= I_SURGE && t < I_SURGE + 0.5) fov -= 7 * Math.sin((Math.PI * (t - I_SURGE)) / 0.5);
  const n = (s) => Math.sin(t * s) * Math.sin(t * s * 0.63 + 1.7);
  camera.position.set(x + n(31) * sh, y + n(37) * sh, z + n(29) * sh);
  camera.rotation.set(pitch + n(23) * sh * 0.3, yaw + n(19) * sh * 0.3, roll);
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}
// rack focus / depth-of-field feel: edge defocus mask (CSS backdrop blur), centre + radius + strength animated per shot
function introDof(t) {
  const d = $('iDof');
  let on = INTRO.dof && POST.quality <= 1,
    fx = 50,
    fy = 50,
    fr = 46,
    bl = 3;
  if (t < 8.2) {
    const u = clamp((t - 0.4) / 1.9, 0, 1);
    fr = lin(0, 46, ssm(u));
    bl = lin(7, 2.2, ssm(u));
    const r = ssm((t - 4.6) / 1.8);
    fx = lin(26, 70, r);
    if (t < 4.6) fx = 26;
    fy = 55;
  } else if (t < 12.6) {
    fy = 30;
    fr = 46;
    bl = 2.6;
  } else if (t < 21.2) {
    fy = lin(75, 38, ssm((t - 12.6) / 8.6));
    fr = 46;
    bl = 2.4;
  } else if (t < 27.6) {
    const u = ssm((t - 21.2) / 4);
    fx = 50;
    fy = 55;
    fr = lin(62, 20, u);
    bl = lin(2.4, 5.5, u);
    if (t > 26.4) {
      fr = lin(20, 52, ssm((t - 26.4) / 1.2));
      bl = lin(5.5, 2.6, ssm((t - 26.4) / 1.2));
    }
  } else if (t < 31.9) {
    const u = ssm((t - 27.6) / 1.2);
    fx = 52;
    fy = 48;
    fr = lin(2, 34, u);
    bl = lin(8, 4.5, u);
  } else if (t < I_SURGE) {
    fx = 55;
    fy = 52;
    fr = lin(38, 28, ssm((t - 31.9) / 6.4));
    bl = 3;
  } else {
    const u = clamp((t - I_SURGE) / 4.5, 0, 1);
    fr = 40;
    bl = lin(4, 0, ssm(u));
    if (u >= 1) on = false;
  }
  d.classList.toggle('on', on);
  if (on) {
    d.style.setProperty('--db', bl.toFixed(2) + 'px');
    d.style.setProperty('--fr', Math.max(1, fr).toFixed(1) + '%');
    d.style.setProperty('--fx', fx.toFixed(1) + '%');
    d.style.setProperty('--fy', fy.toFixed(1) + '%');
  }
}
function introPost(t) {
  const u = matFinal.uniforms,
    b = INTRO.post;
  if (!b) return;
  let ca = b.ca;
  for (const [tt, a, k] of [
    [I_BRK, 0.012, 3],
    [27.6, 0.01, 4],
    [31.9, 0.006, 5],
    [I_SURGE, 0.022, 2.2],
  ]) {
    const d = t - tt;
    if (d > 0) ca += a * Math.exp(-d * k);
  }
  for (let k = 0; k < IZ.length; k++) {
    const d = t - IZ[k][0];
    if (d > 0 && d < 0.4) ca += 0.005 * (1 - d / 0.4);
  }
  u.uCA.value = ca;
  u.uVig.value = b.vig + 0.16;
  u.uGrain.value = b.grain * 1.5;
  u.uExp.value =
    b.exp *
    (1 + 0.3 * (1 - clamp(LIGHTS.power / 0.5, 0, 1))) *
    (t >= I_SURGE ? 1 + 0.3 * Math.exp(-(t - I_SURGE) * 4) : 1);
}
const I_GRAIN = (() => {
  const c = $('iGrain'),
    g = c.getContext('2d'),
    im = g.createImageData(c.width, c.height);
  return { c, g, im, n: 0 };
})();
function introDOM(t, dt) {
  I_GRAIN.n++;
  if (I_GRAIN.n % 2 === 0) {
    const d = I_GRAIN.im.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = (Math.random() * 255) | 0;
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = 120;
    }
    I_GRAIN.g.putImageData(I_GRAIN.im, 0, 0);
  }
  let cap = null;
  for (const c of ICAP) if (t >= c[0] && t < c[1]) cap = c;
  let card = null;
  for (const c of ICARD) if (t >= c[0] && t < c[1]) card = c;
  const key =
    (cap ? cap[2] : '') +
    '|' +
    (card ? card[2] : '') +
    '|' +
    (t > 1.5 && !INTRO.skipping && t < I_SURGE ? 1 : 0);
  if (key !== INTRO.key) {
    INTRO.key = key;
    const el = $('iCap');
    if (cap) {
      el.innerHTML = cap[2] + (cap[3] ? '<small>' + cap[3] + '</small>' : '');
      el.classList.add('show');
    } else el.classList.remove('show');
    const cd = $('iCard');
    if (card) {
      $('iCardT').textContent = card[2];
      cd.classList.add('show');
    } else cd.classList.remove('show');
    $('iSkip').classList.toggle('show', t > 1.5 && !INTRO.skipping && t < I_SURGE);
  }
  if (t >= I_SURGE && !INTRO.slam) {
    INTRO.slam = true;
    $('iTitle').classList.add('slam');
    const f = $('iFlash');
    f.style.transition = 'none';
    f.style.opacity = '0.85';
    void f.offsetWidth;
    f.style.transition = 'opacity .7s ease-out';
    f.style.opacity = '0';
  }
  if (t >= 44.7 && !INTRO.out) {
    INTRO.out = true;
    $('intro').classList.add('out');
  }
  INTRO.last = t;
}
function introUpdate(dt) {
  if (!INTRO.on) return;
  INTRO.t += dt;
  // The intro score is scheduled on the AudioContext clock, while INTRO.t advances by the frame dt, which the
  // loop clamps to 50 ms. Whenever a frame takes longer than that (heavy first frames, shader compiles), the
  // picture falls behind the sound, so the boom lands before the Colossus reveal. Follow the audio clock forward
  // (never backward) so every hit stays on its picture. Tests that step the intro by hand run it faster than
  // real time, so INTRO.t is ahead of the audio clock there and this never pulls it.
  if (A.ctx && INTRO.t0 != null && A.ctx.state === 'running') {
    const audioT = A.ctx.currentTime - INTRO.t0;
    if (audioT > INTRO.t) INTRO.t = audioT;
  }
  const t = INTRO.t;
  if (t >= I_SURGE && !INTRO.music) {
    INTRO.music = true;
    if (A.music) {
      A.music.gain.cancelScheduledValues(0);
      A.music.gain.value = musicLevel();
    }
    TRACKS[1].startBar = 8;
    playTrack(1, 0.04);
    TRACKS[1].startBar = 0;
    if (A.ctx && A.cur && A.cur.i === 1) A.cur.next = A.ctx.currentTime + 0.03;
  } // the level theme enters on its DROP section, on the title slam

  introApplyLight(t);
  introCamera(t);
  introKioskSolid();
  const cx = camera.position.x,
    cz = camera.position.z;
  for (const a of INTRO.actors) introActor(a, t, cx, cz);
  introBoss(t, cx, cz);
  updateLights(dt, G.time, camera.position);
  {
    const em = introEmergency(t);
    if (em > 0 && t < I_SURGE) {
      const pu = 0.65 + 0.35 * Math.sin(t * 2.6);
      flickMeshes[0].color.setRGB(2.4 * em * pu, 0.12 * em, 0.18 * em);
      flickMeshes[1].color.setRGB(1.2 * em * pu, 0.06 * em, 0.1 * em);
    }
  }
  introPost(t);
  introDof(t);
  introDOM(t, dt);
  if (t >= INTRO.dur) finishIntro(true);
}
// ---- score + sound design, scheduled once on its own buses so a skip can silence everything instantly ----
function introAudio() {
  if (!A.ctx) return;
  A.iSrc = recSources(A.ctx, introAudioBuild);
  INTRO.srcs = A.iSrc;
} // every oscillator / noise source the intro schedules is recorded, so a skip can really stop them
function introAudioBuild() {
  if (!A.ctx) return;
  const ctx = A.ctx,
    t0 = ctx.currentTime + 0.06;
  INTRO.t0 = t0;
  const M = ctx.createGain();
  M.gain.value = PREF.music * 2.2;
  M.connect(A.master);
  const S = ctx.createGain();
  S.gain.value = 1.5;
  S.connect(A.sfx);
  A.iM = M;
  A.iS = S;
  const at = (s) => t0 + s,
    prv = ctx.createGain();
  prv.gain.value = 0.5;
  prv.connect(A.revIn);
  A.iPrv = prv;
  const pa = ctx.createBiquadFilter();
  pa.type = 'highpass';
  pa.frequency.value = 420;
  const pl = ctx.createBiquadFilter();
  pl.type = 'lowpass';
  pl.frequency.value = 3400;
  const pq = ctx.createBiquadFilter();
  pq.type = 'peaking';
  pq.frequency.value = 1500;
  pq.gain.value = 6;
  const pg = ctx.createGain();
  pg.gain.value = 1;
  pa.connect(pq);
  pq.connect(pl);
  pl.connect(pg);
  pg.connect(S);
  pl.connect(prv);
  // --- room tone + mains hum (saw through lowpass; pitch sags and a section's worth of load drops out at each zone, then spins down at the breaker)
  const bed = ctx.createBufferSource();
  bed.buffer = A.noise;
  bed.loop = true;
  const bf = ctx.createBiquadFilter();
  bf.type = 'lowpass';
  bf.frequency.value = 260;
  const bg = ctx.createGain();
  bg.gain.setValueAtTime(0.0001, at(0));
  bg.gain.linearRampToValueAtTime(0.1, at(2));
  bg.gain.setValueAtTime(0.1, at(I_BRK - 0.2));
  bg.gain.exponentialRampToValueAtTime(0.0001, at(I_BRK + 0.6));
  bed.connect(bf);
  bf.connect(bg);
  bg.connect(S);
  bed.start(at(0));
  bed.stop(at(21.2));
  {
    const ho = ctx.createOscillator();
    ho.type = 'sawtooth';
    const hf = ctx.createBiquadFilter();
    hf.type = 'lowpass';
    hf.frequency.value = 520;
    const hg = ctx.createGain();
    ho.connect(hf);
    hf.connect(hg);
    hg.connect(S);
    hg.connect(prv);
    ho.frequency.setValueAtTime(60, at(0));
    hg.gain.setValueAtTime(0.0001, at(0));
    hg.gain.linearRampToValueAtTime(0.012, at(3));
    hg.gain.setValueAtTime(0.012, at(IZ[0][0] - 0.2));
    IZ.forEach(([T], k) => {
      const f1 = 60 * (1 - 0.045 * (k + 1));
      ho.frequency.setValueAtTime(60 * (1 - 0.045 * k), at(T - 0.05));
      ho.frequency.exponentialRampToValueAtTime(f1, at(T + 0.45));
      hg.gain.linearRampToValueAtTime(0.012 + 0.03 * (k + 1) * 0.5, at(T - 0.05));
      hg.gain.linearRampToValueAtTime(0.012 + 0.014 * (k + 1), at(T + 0.45));
    });
    ho.frequency.setValueAtTime(48, at(I_BRK - 0.05));
    ho.frequency.exponentialRampToValueAtTime(14, at(I_BRK + 1.3));
    hg.gain.setValueAtTime(0.1, at(I_BRK - 0.05));
    hg.gain.exponentialRampToValueAtTime(0.0001, at(I_BRK + 1.2));
    ho.start(at(0));
    ho.stop(at(I_BRK + 1.5));
  }
  tone('sine', 60, 0, at(0.2), 19.5, 0.05, S, 1.5);
  // --- muzak (soft Cmaj7 arpeggio), ducks under the PA, tape-stops after the announcement
  const mz = ctx.createGain();
  mz.gain.setValueAtTime(0.0001, at(0));
  mz.gain.linearRampToValueAtTime(0.9, at(1.2));
  mz.gain.linearRampToValueAtTime(0.35, at(8.9));
  mz.gain.setValueAtTime(0.35, at(12.2));
  mz.gain.linearRampToValueAtTime(0.0001, at(12.9));
  const mlp = ctx.createBiquadFilter();
  mlp.type = 'lowpass';
  mlp.frequency.value = 1500;
  mz.connect(mlp);
  mlp.connect(M);
  mlp.connect(prv);
  {
    const ch = [60, 64, 67, 71, 74, 71, 67, 64],
      step = 60 / 84 / 2;
    for (let k = 0; 0.5 + k * step < 12.3; k++) {
      const n = ch[k % 8] + ((k >> 3) & 1 ? 5 : 0);
      tone('triangle', mtof(n), 0, at(0.5 + k * step), 0.55, 0.05, mz, 0.01);
      if (k % 4 === 0) tone('sine', mtof(n - 24), 0, at(0.5 + k * step), 1.1, 0.06, mz, 0.02);
    }
    tone('sine', 262, 55, at(12.2), 0.8, 0.06, mz, 0.02);
  }
  // --- PA: chime, then a synthesised "announcer" (formant vowels + sibilant noise; deliberately unintelligible, like a real mall PA)
  const bell = (f, s, d, v) => {
    tone('sine', f, 0, at(s), d, v, pg, 0.004);
    tone('sine', f * 2.756, 0, at(s), d * 0.45, v * 0.22, pg, 0.003);
    tone('sine', f * 4.1, 0, at(s), d * 0.2, v * 0.08, pg, 0.003);
  };
  noise(at(8.28), 0.06, 0.12, 'bandpass', 2000, 0, pg, 1);
  bell(783.99, 8.35, 1.2, 0.22);
  bell(659.25, 8.8, 1.2, 0.22);
  bell(523.25, 9.25, 1.8, 0.24);
  const FM = { a: [800, 1200], e: [520, 1850], i: [310, 2250], o: [500, 900], u: [330, 850] };
  const SY = [
    ['a', 0],
    ['e', 1],
    ['a', 0],
    ['o', 1],
    ['e', 0],
    0.34,
    ['e', 0],
    ['o', 0],
    ['i', 1],
    ['a', 0],
    ['o', 0],
    0.4,
    ['i', 0],
    ['e', 0],
    ['o', 0],
    ['e', 0],
    ['u', 0],
    ['e', 0],
    ['i', 0],
    ['e', 0],
    ['e', 1],
    ['i', 1],
  ];
  {
    let s = 9.55;
    const f0 = 112;
    SY.forEach((q, i) => {
      if (typeof q === 'number') {
        s += q;
        return;
      }
      const [v, sib] = q,
        d = 0.17,
        fx = FM[v],
        o = ctx.createOscillator();
      o.type = 'sawtooth';
      const pf = f0 * (1 - 0.05 * (i / SY.length)) * (1 + 0.04 * Math.sin(i * 1.7));
      o.frequency.setValueAtTime(pf * 1.03, at(s));
      o.frequency.linearRampToValueAtTime(pf * 0.97, at(s + d));
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at(s));
      g.gain.linearRampToValueAtTime(0.5, at(s + 0.03));
      g.gain.linearRampToValueAtTime(0.0001, at(s + d));
      for (const [fq, qq, gn] of [
        [fx[0], 7, 1],
        [fx[1], 9, 0.55],
      ]) {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = fq;
        bp.Q.value = qq;
        const bgn = ctx.createGain();
        bgn.gain.value = gn * 1.6;
        o.connect(bp);
        bp.connect(bgn);
        bgn.connect(g);
      }
      g.connect(pa);
      o.start(at(s));
      o.stop(at(s + d + 0.05));
      if (sib) noise(at(s - 0.02), 0.09, 0.1, 'highpass', 4500, 0, pa, 0.7);
      s += d + 0.035;
    });
  }
  noise(at(14.3), 0.05, 0.1, 'bandpass', 2200, 0, pg, 1); // PA click-off
  // --- sections going dark: relay clunk, falling whine, sparking ticks, tube flicker buzz; then the main breaker
  IZ.forEach(([T], k) => {
    const s = at(T);
    for (let q = 0; q < 4; q++) noise(s - 0.42 + q * 0.11, 0.03, 0.2, 'highpass', 4200, 0, S);
    noise(s - 0.45, 0.45, 0.05, 'bandpass', 7200, 0, S, 3);
    noise(s, 0.14, 0.55, 'lowpass', 1000, 220, S, 1.2);
    tone('sine', 120 - k * 8, 36, s, 0.4, 0.75, S, 0.002);
    tone('square', 70, 46, s + 0.03, 0.12, 0.22, S, 0.002, 320);
    tone('sawtooth', 900 - k * 110, 70, s, 0.9, 0.07, S, 0.01, 1800);
    noise(s + 0.02, 0.5, 0.12, 'bandpass', 800 + k * 200, 200, A.revIn, 1.4);
  });
  {
    const s = at(I_BRK);
    tone('sine', 78, 24, s, 1.9, 1.0, S, 0.003);
    noise(s, 0.5, 0.7, 'lowpass', 900, 90, S, 1.0);
    tone('square', 55, 38, s + 0.02, 0.2, 0.3, S, 0.002, 280);
    noise(s + 0.02, 0.3, 0.3, 'bandpass', 1400, 400, A.revIn, 1.3);
    noise(s - 0.01, 0.09, 0.5, 'highpass', 3000, 0, S);
    // emergency lighting: relay click + low inverter drone with a slow beacon tremolo
    noise(at(I_EM), 0.05, 0.25, 'highpass', 1800, 0, S);
    tone('square', 180, 120, at(I_EM), 0.1, 0.1, S, 0.002, 900);
    const eo = ctx.createOscillator();
    eo.type = 'triangle';
    eo.frequency.value = 55;
    const eg = ctx.createGain();
    eg.gain.setValueAtTime(0.0001, at(I_EM));
    eg.gain.linearRampToValueAtTime(0.07, at(I_EM + 1.6));
    eg.gain.setValueAtTime(0.07, at(I_SURGE - 1));
    eg.gain.linearRampToValueAtTime(0.0001, at(I_SURGE));
    const lf = ctx.createOscillator();
    lf.frequency.value = 0.4;
    const lg = ctx.createGain();
    lg.gain.value = 0.03;
    lf.connect(lg);
    lg.connect(eg.gain);
    eo.connect(eg);
    eg.connect(M);
    eg.connect(prv);
    eo.start(at(I_EM));
    lf.start(at(I_EM));
    eo.stop(at(I_SURGE));
    lf.stop(at(I_SURGE));
  }
  // --- S4: forearm ticks, creaks as heads turn, window hero, the row steps down together
  for (let q = 0; q < 14; q++)
    tone(
      'triangle',
      rand(520, 760),
      280,
      at(22.0 + q * 0.19 + (q % 3) * 0.05),
      0.035,
      0.07,
      S,
      0.001,
    );
  tone('sawtooth', 85, 52, at(25.1), 1.2, 0.04, S, 0.2, 420);
  tone('sawtooth', 70, 45, at(24.8), 2.4, 0.045, S, 0.4, 360);
  tone('triangle', 900, 300, at(26.1), 0.05, 0.1, S, 0.001);
  {
    const s = at(26.0 + 0.5);
    for (let q = 0; q < 2; q++) {
      tone('triangle', 420, 200, s + q * 0.62, 0.05, 0.18, S, 0.001);
      noise(s + q * 0.62, 0.08, 0.2, 'bandpass', 1800, 700, S, 1.2);
      tone('sine', 90, 45, s + q * 0.62, 0.18, 0.25, S, 0.002);
    }
  }
  for (let k = 0; at(23.0 + k * 1.2) < at(I_SURGE - 0.3); k++) {
    const s = at(23.0 + k * 1.2),
      v = 0.1 + Math.min(k, 12) * 0.03;
    tone('sine', 64, 36, s, 0.16, v, M, 0.004);
    tone('sine', 58, 34, s + 0.23, 0.16, v * 0.75, M, 0.004);
  }
  // --- cut hit into the boss tease: reverse swell + impact; then groan / rumble
  {
    const rs = ctx.createBufferSource();
    rs.buffer = A.noise;
    const rf = ctx.createBiquadFilter();
    rf.type = 'bandpass';
    rf.Q.value = 1.5;
    rf.frequency.setValueAtTime(300, at(25.6));
    rf.frequency.exponentialRampToValueAtTime(5000, at(27.58));
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.0001, at(25.6));
    rg.gain.exponentialRampToValueAtTime(0.35, at(27.55));
    rg.gain.setValueAtTime(0.0001, at(27.6));
    rs.connect(rf);
    rf.connect(rg);
    rg.connect(M);
    rs.start(at(25.6));
    rs.stop(at(27.7));
  }
  {
    const s = at(27.6);
    tone('sine', 100, 28, s, 1.6, 0.95, M, 0.002);
    noise(s, 0.9, 0.5, 'lowpass', 2400, 150, M, 0.8);
    tone('sawtooth', 55, 40, s, 1.4, 0.14, M, 0.003, 700);
    noise(s, 0.4, 0.4, 'bandpass', 1200, 300, A.revIn, 1.0);
    tone('sine', 34, 27, at(27.8), 4.2, 0.55, M, 0.8);
    tone('sawtooth', 62, 44, at(29.2), 2.4, 0.07, S, 0.5, 280);
    noise(at(27.9), 4, 0.07, 'lowpass', 160, 90, M, 1);
    for (const q of [28.8, 30.0, 31.0]) {
      tone('sine', 52, 26, at(q), 0.5, 0.55, M, 0.003);
      noise(at(q), 0.2, 0.22, 'lowpass', 400, 100, M, 0.8);
    }
    tone('sine', 1760, 0, at(30.7), 2.4, 0.04, M, 0.003);
    tone('sine', 1864.7, 0, at(30.7), 2.4, 0.035, M, 0.003);
  }
  tone('sine', 80, 20, at(31.9), 0.5, 0.45, M, 0.002);
  noise(at(31.9), 0.05, 0.4, 'highpass', 2500, 0, M);
  // --- build into the drop (A minor, 118 BPM): bass pulse, arp, snare roll, riser
  {
    const st = 60 / 118 / 2,
      pat = [0, 0, 12, 0, 0, 0, 10, 0];
    for (let k = 0; 31.95 + k * st < I_SURGE - 0.06; k++) {
      const s = 31.95 + k * st,
        pr = clamp((s - 31.9) / 6.4, 0, 1);
      tone(
        'sawtooth',
        mtof(33 + pat[k % 8]),
        0,
        at(s),
        st * 0.95,
        0.07 + 0.12 * pr,
        M,
        0.004,
        220 + 1700 * pr * pr,
      );
      if (pr > 0.08 && k % 4 === 0) tone('sine', 55, 40, at(s), 0.14, 0.4 * pr, M, 0.002);
    }
    const arp = [57, 60, 64, 60, 69, 64, 60, 64];
    for (let k = 0; 35.0 + k * st < I_SURGE - 0.06; k++) {
      const s = 35.0 + k * st,
        pr = clamp((s - 35) / 3.3, 0, 1);
      tone(
        'square',
        mtof(arp[k % 8]),
        0,
        at(s),
        st * 0.8,
        0.02 + 0.03 * pr,
        M,
        0.002,
        800 + 3600 * pr,
      );
    }
    let s = 36.6,
      d = 0.254;
    while (s < I_SURGE - 0.05) {
      noise(at(s), 0.09, 0.14 + (0.2 * (s - 36.6)) / 1.7, 'bandpass', 2200, 0, M, 0.8);
      s += d;
      d = Math.max(0.045, d * 0.82);
    }
    const rs = ctx.createBufferSource();
    rs.buffer = A.noise;
    rs.loop = true;
    const rf = ctx.createBiquadFilter();
    rf.type = 'highpass';
    rf.frequency.setValueAtTime(300, at(34.4));
    rf.frequency.exponentialRampToValueAtTime(8000, at(I_SURGE - 0.05));
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.0001, at(34.4));
    rg.gain.exponentialRampToValueAtTime(0.3, at(I_SURGE - 0.06));
    rg.gain.setValueAtTime(0.0001, at(I_SURGE - 0.03));
    rs.connect(rf);
    rf.connect(rg);
    rg.connect(M);
    rs.start(at(34.4));
    rs.stop(at(I_SURGE));
    tone('sawtooth', 110, 880, at(35.2), 3.0, 0.07, M, 1.5, 3000);
  }
  // --- DROP / title slam: kick + sub, crack, power chord, glass bells, electrical surge (the game's own track 1 starts on the same frame)
  {
    const s = at(I_SURGE),
      ds = ctx.createWaveShaper();
    ds.curve = distCurve(3.0);
    const dg = ctx.createGain();
    dg.gain.value = 0.5;
    ds.connect(dg);
    dg.connect(M);
    dg.connect(prv);
    tone('sine', 150, 32, s, 1.0, 1.0, M, 0.001);
    tone('sine', 52, 30, s, 2.2, 0.8, M, 0.004);
    noise(s, 0.03, 0.8, 'highpass', 3200, 0, M);
    noise(s, 2.2, 0.38, 'highpass', 3000, 6000, M, 0.7);
    noise(s, 1.3, 0.4, 'lowpass', 6000, 200, M, 0.9);
    for (const f of [55, 82.41, 110, 130.81]) {
      tone('sawtooth', f, f * 0.99, s, 1.9, 0.14, ds, 0.004, 2400);
      tone('sawtooth', f * 1.008, f, s, 1.9, 0.1, ds, 0.004, 2400);
    }
    tone('sine', 1760, 0, s, 2.8, 0.05, M, 0.003);
    tone('sine', 2093, 0, s, 2.8, 0.04, M, 0.003);
    noise(s, 0.4, 0.35, 'bandpass', 3000, 900, S, 1.4);
    tone('sawtooth', 220, 60, s + 0.04, 0.6, 0.12, S, 0.01, 1600);
  }
  // --- carry the drop through the title hold: pad sustain + 118 BPM Future Club groove (the slam chord decays by ~2 s and would otherwise leave a hole)
  {
    const st = 60 / 118 / 4,
      end = I_END,
      chs = [
        [0, 'm'],
        [8, 'M'],
        [3, 'M'],
        [10, 'M'],
      ],
      bass = [0, 0, 12, 0, 0, 12, 0, 12, 0, 0, 12, 0, 12, 0, 7, 12];
    const degOf = (cr, q) => {
      const third = q === 'm' ? 3 : 4,
        low = cr > 6 ? 12 : 0;
      return { root: 57 - 24 + cr - low, third, cr, low };
    };
    for (let bar = 0; I_SURGE + bar * st * 16 < end; bar++) {
      const tBar = I_SURGE + bar * st * 16,
        { root, third } = degOf(...chs[bar % 4]);
      const p0 = bar === 0 ? I_SURGE + 0.8 : tBar - 0.08,
        p1 = Math.min(tBar + st * 16 + 0.12, end);
      if (p1 <= p0) break;
      const pg = ctx.createGain();
      pg.connect(M);
      pg.connect(prv);
      pg.gain.setValueAtTime(0.0001, at(p0));
      pg.gain.linearRampToValueAtTime(0.022, at(p0 + (bar === 0 ? 0.7 : 0.12)));
      pg.gain.setValueAtTime(0.022, at(Math.max(p0 + (bar === 0 ? 0.7 : 0.12), p1 - 0.18)));
      pg.gain.linearRampToValueAtTime(0.0001, at(p1));
      for (const iv of [0, third, 7, 12]) {
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 2000;
        lp.connect(pg);
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = mtof(root + 12 + iv);
        const o2 = ctx.createOscillator();
        o2.type = 'sawtooth';
        o2.frequency.value = mtof(root + 12 + iv) * 1.007;
        o.connect(lp);
        o2.connect(lp);
        o.start(at(p0));
        o2.start(at(p0));
        o.stop(at(p1) + 0.05);
        o2.stop(at(p1) + 0.05);
      }
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.value = mtof(root);
      sub.connect(pg);
      sub.start(at(p0));
      sub.stop(at(p1) + 0.05);
    }
    for (let k = 1; I_SURGE + k * st < end - 0.04; k++) {
      const s = at(I_SURGE + k * st),
        step = k % 16,
        { root, third, cr, low } = degOf(...chs[Math.floor(k / 16) % 4]);
      if (step % 4 === 0) {
        tone('sine', 150, 42, s, 0.16, 0.72, M, 0.002);
        noise(s, 0.01, 0.24, 'highpass', 4500, 0, M);
        tone('square', 60, 40, s, 0.05, 0.18, M, 0.002, 300);
      }
      if (step === 4 || step === 12) {
        noise(s, 0.2, 0.48, 'bandpass', 1700, 0, M, 0.8);
        tone('triangle', 190, 130, s, 0.1, 0.3, M);
        noise(s, 0.12, 0.24, 'highpass', 1500, 0, M);
      }
      if (step % 4 === 2) noise(s, 0.07, 0.13, 'highpass', 7500, 0, M);
      if (step % 2 === 1) noise(s, 0.02, 0.04, 'highpass', 9000, 0, M);
      const bp = bass[step];
      if (bp >= 0) {
        const n = root + bp;
        tone('sawtooth', mtof(n), 0, s, st * 0.9, 0.16, M, 0.003, 1700);
        tone('square', mtof(n - 12), 0, s, st * 0.9, 0.11, M, 0.003, 320);
      }
      const n = 57 + cr - low + [0, third, 7, 12, 12 + third][[0, 1, 2, 1, 2, 1, 0, 1][k % 8]] + 12;
      tone('square', mtof(n), 0, s, st * 0.75, 0.035, M, 0.002, 2800);
    }
  }
}
function introAudioStop(fast) {
  // silence ALL intro audio: dry buses, the reverb send (it feeds the shared reverb), and every scheduled source (muzak, PA chime + announcer, hum, drop)
  const ctx = A.ctx;
  if (!ctx) return;
  const t = ctx.currentTime,
    fd = fast ? 0.18 : 0.6;
  for (const g of [A.iM, A.iS, A.iPrv])
    if (g) {
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(0, t + fd);
      setTimeout(
        () => {
          try {
            g.disconnect();
          } catch (e) {}
        },
        fast ? 400 : 1000,
      );
    }
  for (const s of A.iSrc || []) {
    try {
      s.stop(t + fd + 0.02);
    } catch (e) {}
  }
  A.iM = A.iS = A.iPrv = null;
  A.iSrc = null;
}
// ---- flow ----
function startIntro() {
  if (state === 'intro') return;
  initAudio();
  stopPA(true);
  paReset();
  clearWorld();
  boss = null;
  clearBossFx();
  for (const k in keys) keys[k] = false;
  mouseDown = false;
  adsHeld = false;
  state = 'intro';
  INTRO.on = true;
  INTRO.t = 0;
  INTRO.key = '';
  INTRO.skipping = false;
  INTRO.last = -1;
  INTRO.heroOut = null;
  INTRO.music = false;
  INTRO.slam = false;
  INTRO.out = false;
  drawWeapon = false;
  SCOPE_EL.style.display = 'none';
  showScreen(null);
  if (A.music) {
    A.music.gain.cancelScheduledValues(0);
    A.music.gain.value = musicLevel();
  }
  introCollect();
  introActors();
  introApplyLight(0);
  introCamera(0);
  if (INTRO.boss) {
    INTRO.boss.root.visible = true;
    try {
      renderer.compile(scene, camera);
    } catch (e) {}
    INTRO.boss.root.visible = false;
  } // warm the boss shaders behind the fade
  // The Colossus backlight glow is frustum-culled until the camera cuts to the Colossus at 27.6 s, so the back-face
  // shader of its double-sided additive material used to compile on that very cut frame. That held the reveal frame
  // back until after the boom. Draw the reveal shot once here, offscreen, so the shader is ready before the audio
  // clock starts. renderer.compile() cannot do this: it compiles for the canvas colour space, while the scene is
  // drawn into the linear post-processing target, which uses different shader programs.
  if (INTRO.glow) {
    try {
      introCamera(27.6);
      if (INTRO.boss) {
        INTRO.boss.root.visible = true;
        INTRO.boss.sync();
      }
      INTRO.glow.visible = true;
      if (typeof distCull === 'function') distCull();
      const prevTarget = renderer.getRenderTarget();
      renderer.setRenderTarget(POST.on ? rtScene : null);
      renderer.render(scene, camera);
      renderer.setRenderTarget(prevTarget);
    } catch (e) {}
    INTRO.glow.visible = false;
    if (INTRO.boss) INTRO.boss.root.visible = false;
    introCamera(0);
  }
  introAudio();
  const I = $('intro');
  I.classList.remove('out');
  I.classList.add('on');
  $('iCap').classList.remove('show');
  $('iCard').classList.remove('show');
  $('iSkip').classList.remove('show');
  $('iTitle').classList.remove('slam');
  const f = $('iFade');
  f.style.transition = 'none';
  f.style.opacity = '1';
  void f.offsetWidth;
  f.style.transition = 'opacity 1.4s ease';
  f.style.opacity = '0';
}
function finishIntro(natural) {
  if (!INTRO.on) return;
  introKioskSolid(true);
  INTRO.on = false;
  INTRO.actors.length = 0;
  INTRO.hero = null;
  introAudioStop(!natural);
  introRestore();
  resetGame();
  state = 'playing';
  showScreen(null);
  for (const k in keys) keys[k] = false;
  player.pos.set(START[0], START[1], START[2]);
  player.yaw = -Math.PI / 2;
  player.pitch = 0;
  camera.position.set(START[0], START[1] + EYE, START[2]);
  camera.rotation.set(0, -Math.PI / 2, 0);
  camera.fov = 75;
  camera.updateProjectionMatrix();
  playTrack(1);
  if (A.music) {
    A.music.gain.cancelScheduledValues(0);
    A.music.gain.value = musicLevel();
  }
  const I = $('intro');
  $('iCap').classList.remove('show');
  $('iCard').classList.remove('show');
  $('iSkip').classList.remove('show');
  const f = $('iFade');
  if (natural) {
    I.classList.remove('on');
    f.style.transition = 'none';
    f.style.opacity = '1';
  } else {
    f.style.transition = 'opacity .5s ease';
    f.style.opacity = '0';
    setTimeout(() => {
      if (state !== 'intro') I.classList.remove('on');
      f.style.transition = 'none';
      f.style.opacity = '1';
    }, 560);
  }
  if (typeof warmGameplay === 'function') warmGameplay();
  lockPointer();
}
function skipIntro() {
  if (state !== 'intro' || !INTRO.on || INTRO.skipping || INTRO.t < 0.5) return;
  INTRO.skipping = true;
  $('iSkip').classList.remove('show');
  introAudioStop(true);
  const f = $('iFade');
  f.style.transition = 'opacity .22s ease';
  f.style.opacity = '1';
  setTimeout(() => finishIntro(false), 240);
}
addEventListener('keydown', (e) => {
  if (state === 'intro' && ['Space', 'Enter', 'NumpadEnter', 'Escape'].includes(e.code)) {
    e.preventDefault();
    skipIntro();
  }
});
addEventListener('pointerdown', () => {
  if (state === 'intro') skipIntro();
});

// Straight intro dolly through the map kiosk at (-68, 0), kept solid like the prior version.
// The Blender kiosk end panels break into vertical strips as the camera gets close, so during the intro the old
// solid kiosk body box (the prior version's visible body) is drawn over them. From the frame the camera reaches
// the kiosk's west face until it is past the east face, the whole kiosk group is hidden, so the near plane never
// slices it into segments. Everything is restored once the camera is past it or the intro ends.
let INTRO_KIOSK = null;
function introKioskSolid(restore) {
  if (!INTRO_KIOSK) {
    const k = KIOSKS.find((k) => Math.abs(k.x + 68) < 0.1 && Math.abs(k.z) < 0.1 && k.y === 0);
    if (!k) return;
    const body = k.group.children.find((o) => o.geometry && o.geometry.type === 'BoxGeometry');
    if (!body) return;
    INTRO_KIOSK = { k, body, kids: null, side: body.material.side };
  }
  const S = INTRO_KIOSK,
    east = S.k.x + KIOSK_LONG / 2,
    cx = camera.position.x;
  if (restore || cx > east + 0.1) {
    if (S.kids) {
      S.k.group.children.forEach((o, i) => (o.visible = S.kids[i]));
      S.kids = null;
    }
    if (S.body.material.side !== S.side) {
      S.body.material.side = S.side;
      S.body.material.needsUpdate = true;
    }
    S.body.visible = false;
    return;
  }
  // Keep only the solid opaque box visible with DoubleSide so the camera glides straight through
  // a completely solid interior with zero vertical gaps or clipped Blender trim strips.
  if (!S.kids) S.kids = S.k.group.children.map((o) => o.visible);
  for (const o of S.k.group.children) o.visible = o === S.body;
  if (S.body.material.side !== THREE.DoubleSide) {
    S.body.material.side = THREE.DoubleSide;
    S.body.material.needsUpdate = true;
  }
  S.body.visible = true;
}

// Intro dolly x through the (-68, 0) kiosk: monotone cubic Hermite through these [time, x] knots. It matches the
// original move at 31.9 s (x = -84) and at the 38.3 s surge (x = -67), runs a bit quicker early on, then settles
// to about 1.35 m/s from just before the kiosk until the surge.
const INTRO_KIOSK_DOLLY = [
  [31.9, -84],
  [33.4, -79.6],
  [34.8, -74.0],
  [35.9, -70.6],
  [38.3, -67.0],
];
function introDollyKioskX(t) {
  const K = INTRO_KIOSK_DOLLY,
    n = K.length;
  if (t <= K[0][0]) return K[0][1];
  if (t >= K[n - 1][0]) return K[n - 1][1];
  let i = 0;
  while (t > K[i + 1][0]) i++;
  const slope = (j) =>
    j === 0
      ? (K[1][1] - K[0][1]) / (K[1][0] - K[0][0])
      : j === n - 1
        ? (K[n - 1][1] - K[n - 2][1]) / (K[n - 1][0] - K[n - 2][0])
        : (K[j + 1][1] - K[j - 1][1]) / (K[j + 1][0] - K[j - 1][0]);
  const [t0, x0] = K[i],
    [t1, x1] = K[i + 1],
    h = t1 - t0,
    u = (t - t0) / h,
    m0 = slope(i),
    m1 = slope(i + 1);
  return (
    (2 * u ** 3 - 3 * u ** 2 + 1) * x0 +
    (u ** 3 - 2 * u ** 2 + u) * h * m0 +
    (-2 * u ** 3 + 3 * u ** 2) * x1 +
    (u ** 3 - u ** 2) * h * m1
  );
}
