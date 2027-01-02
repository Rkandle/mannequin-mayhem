// Private-beta asset integration: lightmaps, AO, weapon maps, LODs, kit, panos, storefronts, baked SFX.
let LOW_HEALTH_DUCK = 1;
const BETA_AUDIO = { buf: {}, last: {}, pulse: null, pulseGain: null, ready: false, decoding: null, stepAt: 0 };
const LOD_GEO = {};
var INTERIOR_PLANES = [];
function qualityTier() {
  return typeof POST !== 'undefined' ? POST.quality : 0;
}
async function prepareBetaAssets() {
  if (typeof ASSETS === 'undefined') return;
  await applyLightmaps();
  applyPropAO();
  dressModularKit();
  await applyReflectionPanos();
  applyStorefrontInteriors();
}
function lightmapCanvas(tex) {
  const img = tex.image;
  const c = document.createElement('canvas');
  c.width = img.width || 512;
  c.height = img.height || 512;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  return g.getImageData(0, 0, c.width, c.height);
}
function sampleLight(data, u, v) {
  const x = Math.max(0, Math.min(data.width - 1, Math.round(u * (data.width - 1))));
  const y = Math.max(0, Math.min(data.height - 1, Math.round((1 - v) * (data.height - 1))));
  const i = (y * data.width + x) * 4;
  return (data.data[i] + data.data[i + 1] + data.data[i + 2]) / 3;
}
async function applyLightmaps() {
  const maps = [null, texFromPng(ASSETS.lightmaps.f1, true), texFromPng(ASSETS.lightmaps.f2, true)];
  await Promise.all(maps.filter(Boolean).map((t) => t.userData.ready));
  // F0 bake peaked at 18/255, so multiplying the ground floor by it would crush the lighting.
  const pixels = [null, lightmapCanvas(maps[1]), lightmapCanvas(maps[2])];
  const cloned = new Map();
  const v = new THREE.Vector3();
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || Array.isArray(o.material)) return;
    if (o.userData.dynamic || o.userData.kit || o === carousel) return;
    if (!o.geometry.attributes.uv || o.isInstancedMesh) return;
    o.updateMatrixWorld(true);
    const pa = o.geometry.attributes.position;
    const uv2 = new Float32Array(pa.count * 2);
    let ySum = 0,
      lit = 0,
      inside = 0;
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld);
      ySum += v.y;
      const u = 0.02 + (0.96 * (v.x + 112)) / 264;
      const vv = 0.02 + (0.96 * (v.z + 30)) / 60;
      uv2[i * 2] = u;
      uv2[i * 2 + 1] = vv;
      if (v.x >= -112 && v.x <= 152 && Math.abs(v.z) <= 30) inside++;
    }
    if (inside < pa.count * 0.6) return;
    const floor = ySum / pa.count < 2.8 ? 0 : ySum / pa.count < 8.4 ? 1 : 2;
    if (floor === 0 || !maps[floor]) return;
    for (let i = 0; i < pa.count; i++) {
      if (sampleLight(pixels[floor], uv2[i * 2], uv2[i * 2 + 1]) > 28) lit++;
    }
    if (lit < pa.count * 0.45) return;
    o.geometry.setAttribute('uv2', new THREE.BufferAttribute(uv2, 2));
    const key = o.material.uuid + ':' + floor;
    let mat = cloned.get(key);
    if (!mat) {
      mat = o.material.clone();
      mat.lightMap = maps[floor];
      mat.lightMapIntensity = qualityTier() >= 2 ? 0.35 : 0.55;
      cloned.set(key, mat);
    }
    o.material = mat;
  });
}
function applyAORecord(mesh, rec) {
  if (!mesh || !rec || !mesh.geometry || rec.v !== mesh.geometry.attributes.position.count) return false;
  const raw = b64bytes(rec.ao);
  if (raw.length < rec.v) return false;
  const col = new Float32Array(rec.v * 3);
  for (let i = 0; i < rec.v; i++) {
    const a = 0.42 + 0.58 * (raw[i] / 255);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = a;
  }
  mesh.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const m of mats) {
    if (!m) continue;
    m.vertexColors = true;
    m.needsUpdate = true;
  }
  return true;
}
function applyPropAO() {
  const verts = ASSETS.aoVerts && ASSETS.aoVerts.props;
  if (!verts) return;
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const prop = o.userData && o.userData.blenderProp;
    const furn = o.userData && o.userData.blenderFurniture;
    if (prop) {
      const [kind, part, mat] = prop.split(':');
      const table = kind === 'carousel' ? verts.carousel : kind === 'car' ? verts.sports_car : null;
      if (table) applyAORecord(o, table[part]);
    }
    if (furn) {
      const propName = furn.split(':')[0];
      applyAORecord(o, verts.furniture && verts.furniture[propName]);
    }
  });
  const fountain = scene.children.find((c) => c.userData && c.userData.blenderFountain);
  if (fountain && verts.fountain) {
    fountain.traverse((o) => {
      if (!o.isMesh || !o.parent) return;
      const key = o.parent.name + ':' + (o.material && o.material.name ? o.material.name : '');
      const byCount = Object.keys(verts.fountain).find((k) => verts.fountain[k].v === o.geometry.attributes.position.count && k.startsWith(o.parent.name + ':'));
      applyAORecord(o, verts.fountain[key] || (byCount ? verts.fountain[byCount] : null));
    });
  }
}
function dressModularKit() {
  const low = qualityTier() >= 2;
  const tier = low ? 'low' : 'high';
  const pieces = ASSETS.kit.pieces;
  const geos = {};
  for (const name of Object.keys(pieces)) geos[name] = decodeCompactGeo(pieces[name][tier]);
  const colMat = (M.column || new THREE.MeshStandardMaterial({ color: 0xc8c4b8, roughness: 0.55 })).clone();
  const fasciaMat = new THREE.MeshStandardMaterial({ color: 0x2a2830, roughness: 0.42, metalness: 0.35 });
  const ceilMat = (M.ceil || colMat).clone();
  const escMat = new THREE.MeshStandardMaterial({ color: 0x8d939c, roughness: 0.32, metalness: 0.7 });
  const dummy = new THREE.Object3D();
  const addInstances = (geo, mat, spots, cast) => {
    if (!spots.length) return;
    const im = new THREE.InstancedMesh(geo, mat, spots.length);
    im.castShadow = !!cast && !low;
    im.receiveShadow = true;
    im.userData.dynamic = true;
    im.userData.kit = true;
    im.frustumCulled = false;
    spots.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(s.rx || 0, s.ry || 0, s.rz || 0);
      dummy.scale.set(s.sx || 1, s.sy || 1, s.sz || 1);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    });
    scene.add(im);
  };
  // Replace plain column cylinders with the beveled kit, stacked to the existing column height. Collision stays on COLS.
  scene.traverse((o) => {
    if (o.isInstancedMesh && o.geometry && o.geometry.type === 'CylinderGeometry' && o.count === COLS.length) o.visible = false;
  });
  const colSpots = [];
  for (const c of COLS) {
    const h = c[3] - c[2];
    const stories = Math.max(1, Math.round(h / 5.6));
    const sy = h / (stories * 5.6);
    const sx = Math.max(0.72, (c[4] * 2) / 0.76);
    for (let i = 0; i < stories; i++) {
      colSpots.push({ x: c[0], y: c[2] + i * 5.6 * sy, z: c[1], sx, sy, sz: sx });
    }
  }
  addInstances(geos.column_beveled, colMat, colSpots, true);
  if (!low) {
    const fascia = [];
    for (const r of RAILS) {
      const alongX = Math.abs(r[1] - r[0]) > Math.abs(r[3] - r[2]);
      const y = r[4];
      if (y < 1) continue;
      if (alongX) {
        const z = (r[2] + r[3]) / 2;
        if (Math.abs(Math.abs(z) - VZ) > 0.4) continue;
        for (let x = r[0] + 4; x <= r[1] - 3.5; x += 8) {
          fascia.push({ x, y: y - 0.02, z: z + (z > 0 ? -0.22 : 0.22), ry: z > 0 ? Math.PI : 0 });
        }
      }
    }
    addInstances(geos.balcony_fascia, fasciaMat, fascia, true);
    const tiles = [];
    for (let x = -96; x <= 136; x += 8) {
      for (const z of [-26, 26]) tiles.push({ x, y: CEIL - 0.2, z });
    }
    addInstances(geos.ceiling_tile, ceilMat, tiles, false);
    const sides = [];
    for (const c of CONNS) {
      if (c.kind && c.kind !== 'esc') continue;
      const x = ((c.x0 || c.xa || 0) + (c.x1 || c.xb || 0)) / 2;
      const z = c.z0 != null ? (c.z0 + c.z1) / 2 : c.zc || 0;
      sides.push({ x, y: c.y0 || 0, z: z + 1.15, ry: Math.PI / 2 });
      sides.push({ x, y: c.y0 || 0, z: z - 1.15, ry: Math.PI / 2 });
    }
    addInstances(geos.escalator_side, escMat, sides, true);
  }
}
async function applyReflectionPanos() {
  try {
    const load = async (key) => {
      const t = texFromPng(ASSETS.panos[key], true);
      t.mapping = THREE.EquirectangularReflectionMapping;
      await t.userData.ready;
      return t;
    };
    const atriumTex = await load('atrium');
    const foodTex = qualityTier() >= 2 ? atriumTex : await load('food');
    const storeTex = qualityTier() >= 2 ? atriumTex : await load('store');
    const pm = new THREE.PMREMGenerator(renderer);
    const bake = (tex) => pm.fromEquirectangular(tex).texture;
    const atrium = bake(atriumTex);
    const food = foodTex === atriumTex ? atrium : bake(foodTex);
    const store = storeTex === atriumTex ? atrium : bake(storeTex);
    pm.dispose();
    const setEnv = (env) => {
      for (const m of [M.floorA, M.floorW, M.floorF]) {
        if (!m) continue;
        m.envMap = env;
        m.envMapIntensity = 0.72;
        m.needsUpdate = true;
      }
      if (typeof LIVED !== 'undefined') LIVED.env = env;
      if (typeof CAR_ENV_MATS !== 'undefined') for (const m of CAR_ENV_MATS) m.envMap = env;
    };
    setEnv(atrium);
    window.__betaEnv = { atrium, food, store, setEnv, cur: 'atrium', blend: 0 };
  } catch (e) {
    console.warn('reflection panoramas unavailable', e);
  }
}
function updateReflectionZone(dt) {
  const E = window.__betaEnv;
  if (!E || qualityTier() >= 2 || typeof player === 'undefined') return;
  const x = player.pos.x;
  const want = x < -70 ? 'store' : x > 90 ? 'food' : 'atrium';
  if (want === E.cur) {
    E.blend = Math.min(1, E.blend + dt * 1.6);
  } else {
    E.blend = Math.max(0, E.blend - dt * 2.2);
    if (E.blend <= 0.02) {
      E.cur = want;
      E.setEnv(E[want]);
    }
  }
  const m = M.floorA;
  if (m) m.envMapIntensity = 0.42 + 0.3 * E.blend;
}
function interiorMaterial(atlas) {
  return new THREE.ShaderMaterial({
    uniforms: {
      tAtlas: { value: atlas },
      uCam: { value: new THREE.Vector3() },
      uDepth: { value: 3.2 },
    },
    vertexShader:
      'varying vec2 vUv; varying vec3 vWorld; varying vec3 vN; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vWorld=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `
      uniform sampler2D tAtlas; uniform vec3 uCam; uniform float uDepth;
      varying vec2 vUv; varying vec3 vWorld; varying vec3 vN;
      vec2 faceUv(vec3 p, vec3 n){
        vec3 a = abs(n);
        if (a.x > a.y && a.x > a.z) return vec2(p.z, p.y);
        if (a.y > a.z) return vec2(p.x, p.z);
        return vec2(p.x, p.y);
      }
      void main(){
        vec3 view = normalize(vWorld - uCam);
        vec3 n = normalize(vN);
        vec3 box = vec3((vUv.x - 0.5) * 2.0, (vUv.y - 0.5) * 2.0, 0.0);
        vec3 dir = normalize(vec3(view.x, view.y, max(0.18, abs(dot(view, n)))));
        vec3 hit = box + dir * uDepth;
        vec3 an = abs(hit);
        float m = max(an.x, max(an.y, an.z));
        hit /= m;
        vec2 fuv = faceUv(hit, hit) * 0.5 + 0.5;
        float col = hit.x > 0.0 ? 0.0 : 1.0;
        float row = 0.0;
        if (an.y >= an.x && an.y >= an.z) { col = 2.0; row = hit.y > 0.0 ? 0.0 : 1.0; fuv = vec2(hit.x, hit.z) * 0.5 + 0.5; }
        else if (an.z >= an.x) { col = hit.z > 0.0 ? 1.0 : 2.0; row = 1.0; }
        else { col = hit.x > 0.0 ? 0.0 : 1.0; row = 0.0; }
        vec2 uv = (vec2(col, row) + clamp(fuv, 0.02, 0.98)) / vec2(3.0, 2.0);
        vec3 interior = texture2D(tAtlas, uv).rgb;
        float fres = pow(1.0 - abs(dot(view, n)), 2.0);
        vec3 glass = mix(interior * 0.92, vec3(0.55, 0.72, 0.85), 0.08 + fres * 0.18);
        gl_FragColor = vec4(glass, 1.0);
      }`,
  });
}
function applyStorefrontInteriors() {
  if (qualityTier() >= 2) return;
  const atlas = {
    arcade: texFromPng(ASSETS.shops.arcade, true),
    records: texFromPng(ASSETS.shops.records, true),
    clothes: texFromPng(ASSETS.shops.clothes, true),
    tech: texFromPng(ASSETS.shops.tech, true),
  };
  const kindOf = (k) => {
    if (atlas[k]) return k;
    if (k === 'video' || k === 'toys') return 'arcade';
    if (k === 'food') return 'records';
    return 'clothes';
  };
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry || o.geometry.type !== 'PlaneGeometry') return;
    const p = o.geometry.parameters;
    if (!p || Math.abs(p.width - 9.6) > 0.05) return;
    const store =
      MAP_STORES.find((s) => Math.abs((s.x0 + s.x1) / 2 - o.position.x) < 0.3 && Math.abs(s.f + 2.2 - o.position.y) < 1.2) || null;
    const key = kindOf(store ? store.k : 'clothes');
    o.userData.interior = true;
    o.material = interiorMaterial(atlas[key]);
    if (!INTERIOR_PLANES) INTERIOR_PLANES = [];
    INTERIOR_PLANES.push(o);
  });
}
function applyWeaponDetailMaps() {
  if (typeof getBlenderMat !== 'function' || typeof ASSETS === 'undefined') return;
  const nrm = texFromPng(ASSETS.weaponMaps.normal, false);
  const rgh = texFromPng(ASSETS.weaponMaps.rough, false);
  const emi = texFromPng(ASSETS.weaponMaps.emissive, true);
  const gn = texFromPng(ASSETS.weaponMaps.gloveNormal, false);
  const gr = texFromPng(ASSETS.weaponMaps.gloveRough, false);
  const ge = texFromPng(ASSETS.weaponMaps.gloveEmissive, true);
  nrm.wrapS = nrm.wrapT = THREE.RepeatWrapping;
  const orig = getBlenderMat;
  getBlenderMat = function (name, envMap) {
    const m = orig(name, envMap);
    if (m.userData.detailMaps) return m;
    m.userData.detailMaps = true;
    m.userData.pendingDetail = { name, nrm, rgh, emi, gn, gr, ge };
    return m;
  };
}
function enableDetailIfBaked(mesh, key) {
  const m = mesh.material;
  if (!m || !m.userData.pendingDetail || !key) return;
  const rec = (ASSETS.weaponUV && ASSETS.weaponUV[key]) || (ASSETS.gloveUV && ASSETS.gloveUV[key]);
  if (!rec || rec.v !== mesh.geometry.attributes.position.count) return;
  const d = m.userData.pendingDetail;
  const glove = d.name.startsWith('glove_') || d.name === 'sleeve_dark';
  m.normalMap = glove ? d.gn : d.nrm;
  m.normalScale = new THREE.Vector2(0.45, 0.45);
  m.roughnessMap = glove ? d.gr : d.rgh;
  if (m.userData.glow) m.emissiveMap = glove ? d.ge : d.emi;
  m.bumpMap = null;
  m.needsUpdate = true;
}
function lodLevelFor(dist, current) {
  const q = qualityTier();
  const cuts = q >= 2 ? [5, 10] : q === 1 ? [10, 20] : [16, 32];
  let lod = dist > cuts[1] ? 2 : dist > cuts[0] ? 1 : 0;
  if (current === 0 && lod === 1 && dist < cuts[0] + 1.5) lod = 0;
  if (current === 1 && lod === 0 && dist > cuts[0] - 1.5) lod = 1;
  if (current === 1 && lod === 2 && dist < cuts[1] + 2) lod = 1;
  if (current === 2 && lod === 1 && dist > cuts[1] - 2) lod = 2;
  return lod;
}
function lodGeo(type, lod, part) {
  const key = type + ':' + lod + ':' + part;
  if (LOD_GEO[key]) return LOD_GEO[key];
  const arch = ASSETS.lods.archetypes[type] || ASSETS.lods.archetypes.normal;
  const rec = arch['lod' + lod] && arch['lod' + lod][part];
  if (!rec) return null;
  return (LOD_GEO[key] = decodeCompactGeo(rec));
}
function tagMannequinLods(e) {
  if (!e || !e.parts) return;
  for (const m of e.parts) {
    if (!m.userData.lodOrig) {
      m.userData.lodOrig = {
        geo: m.geometry,
        sx: m.scale.x,
        sy: m.scale.y,
        sz: m.scale.z,
        rx: m.rotation.x,
        rz: m.rotation.z,
      };
    }
    const g = m.userData.lodOrig.geo;
    let part = '';
    const dressed = m.material && e.mats && m.material !== e.mats[0];
    if (g === MG.pelvis) part = 'pelvis';
    else if (g === MG.chest) part = 'torso';
    else if (g === MG.neck) part = 'neck';
    else if (g === MG.head) part = 'head';
    else if (g === MG.upper) part = 'upper';
    else if (g === MG.fore) part = 'fore';
    else if (g === MG.hand) part = 'hand';
    else if (g === MG.thigh) part = dressed ? 'pants_thigh' : 'thigh';
    else if (g === MG.shin) part = dressed ? 'pants_shin' : 'shin';
    else if (g === MG.foot) part = 'shoe';
    if (part) m.userData.lodPart = part;
  }
  e._lod = 0;
}
function applyMannequinLod(e, lod) {
  const type = e.type === 'big' || e.type === 'elite' ? 'big' : e.type === 'fast' ? 'fast' : 'normal';
  for (const m of e.parts) {
    const part = m.userData.lodPart;
    const orig = m.userData.lodOrig;
    if (!part || !orig) continue;
    if (lod === 0) {
      m.geometry = orig.geo;
      m.scale.set(orig.sx, orig.sy, orig.sz);
      m.rotation.x = orig.rx;
      m.rotation.z = orig.rz;
      continue;
    }
    const geo = lodGeo(type, lod, part);
    if (!geo) continue;
    m.geometry = geo;
    m.scale.set(1, 1, 1);
    if (part === 'pelvis' || part === 'shoe') {
      m.rotation.x = 0;
      m.rotation.z = 0;
    }
  }
}
function updateMannequinLods() {
  if (typeof enemies === 'undefined' || typeof ASSETS === 'undefined' || typeof player === 'undefined') return;
  for (const e of enemies) {
    if (!e.parts || e.boss) continue;
    if (e._lod === undefined) tagMannequinLods(e);
    const dist = e.pos.distanceTo(player.pos);
    const lod = lodLevelFor(dist, e._lod);
    if (lod === e._lod) continue;
    e._lod = lod;
    applyMannequinLod(e, lod);
  }
}
function decodeBetaAudio() {
  if (!A.ctx || BETA_AUDIO.ready || typeof ASSETS === 'undefined') return BETA_AUDIO.decoding;
  if (BETA_AUDIO.decoding) return BETA_AUDIO.decoding;
  BETA_AUDIO.decoding = (async () => {
    const keys = Object.keys(ASSETS.mp3);
    for (const k of keys) {
      const raw = b64bytes(ASSETS.mp3[k]);
      try {
        BETA_AUDIO.buf[k] = await A.ctx.decodeAudioData(raw.buffer.slice(0));
      } catch (err) {}
    }
    BETA_AUDIO.ready = true;
  })();
  return BETA_AUDIO.decoding;
}
function pickClip(prefix) {
  const a = prefix + '_01',
    b = prefix + '_02';
  const last = BETA_AUDIO.last[prefix];
  const choice = last === a && BETA_AUDIO.buf[b] ? b : last === b && BETA_AUDIO.buf[a] ? a : BETA_AUDIO.buf[a] ? a : b;
  BETA_AUDIO.last[prefix] = choice;
  return BETA_AUDIO.buf[choice] || null;
}
function playClip(buf, pos, vol) {
  if (!buf || !A.ctx || !SFX.ok()) return false;
  const src = A.ctx.createBufferSource();
  src.buffer = buf;
  const g = A.ctx.createGain();
  const now = A.ctx.currentTime;
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), now + 0.012);
  const fadeAt = now + Math.max(0.03, buf.duration - 0.03);
  g.gain.setValueAtTime(Math.max(0.0002, vol), fadeAt);
  g.gain.exponentialRampToValueAtTime(0.0001, fadeAt + 0.028);
  src.connect(g);
  let tail = g;
  if (pos && typeof soundOccluded === 'function' && soundOccluded(pos)) {
    const lp = A.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 780;
    g.connect(lp);
    tail = lp;
    g.gain.value = vol * 0.5;
  }
  if (pos && typeof spatialize === 'function') {
    updateListener();
    spatialize(tail, pos.x, pos.y, pos.z);
  } else tail.connect(A.sfx);
  src.start(now);
  return true;
}
function mannequinClip(e, kind) {
  const type = e.type === 'big' || e.type === 'elite' ? 'big' : e.type === 'fast' ? 'fast' : 'normal';
  return pickClip('mq_' + type + '_' + kind);
}
function surfaceAt(x, z, y) {
  if (y > 0.6 && y < 11 && (Math.abs(x + 77) < 5 || Math.abs(x - 43) < 5) && Math.abs(z) < 8) return 'metal_escalator';
  if (Math.abs(z) > 22.2) return 'carpet';
  if (Math.abs(z) > 18.6) return 'glass';
  if (x > 108) return 'wood';
  return 'tile';
}
function playSurfaceImpact(point) {
  decodeBetaAudio();
  if (!point) return;
  const buf = BETA_AUDIO.buf['impact_' + surfaceAt(point.x, point.z, point.y)];
  playClip(buf, point, 0.42);
}
function updateLowHealthAudio() {
  if (!A.ctx || typeof player === 'undefined') return;
  const low = state === 'playing' && player.health < 35 && player.health > 0;
  const target = low ? 0.58 : 1;
  LOW_HEALTH_DUCK += (target - LOW_HEALTH_DUCK) * 0.08;
  if (typeof applyMusicGain === 'function') applyMusicGain(0.25);
  if (!BETA_AUDIO.ready) decodeBetaAudio();
  if (low && !BETA_AUDIO.pulse) {
    const buf = BETA_AUDIO.buf.low_health_pulse_a || BETA_AUDIO.buf.low_health_pulse_b;
    if (!buf) return;
    const src = A.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = A.ctx.createGain();
    g.gain.value = 0.0001;
    src.connect(g);
    g.connect(A.sfx);
    src.start();
    g.gain.exponentialRampToValueAtTime(0.42, A.ctx.currentTime + 0.9);
    BETA_AUDIO.pulse = src;
    BETA_AUDIO.pulseGain = g;
  } else if (!low && BETA_AUDIO.pulse) {
    const g = BETA_AUDIO.pulseGain,
      src = BETA_AUDIO.pulse;
    const now = A.ctx.currentTime;
    g.gain.cancelScheduledValues(now);
    g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    setTimeout(() => {
      try {
        src.stop();
      } catch (e) {}
    }, 500);
    BETA_AUDIO.pulse = null;
    BETA_AUDIO.pulseGain = null;
  }
}
function hookBetaRuntime() {
  applyWeaponDetailMaps();
  if (typeof Mannequin === 'function') {
    const build = Mannequin.prototype.build;
    Mannequin.prototype.build = function () {
      build.call(this);
      tagMannequinLods(this);
    };
  }
  if (typeof enemyCue === 'function') {
    const prev = enemyCue;
    enemyCue = function (e, kind, vol) {
      decodeBetaAudio();
      const mapped = kind === 'step' ? 'move' : kind === 'creak' ? 'wake' : '';
      if (mapped) {
        const buf = mannequinClip(e, mapped);
        if (buf && playClip(buf, e.pos, Math.max(0.12, vol * 0.7))) return;
      }
      prev(e, kind, vol);
    };
  }
  const br = SFX.breakApart.bind(SFX);
  SFX.breakApart = function (e) {
    decodeBetaAudio();
    const buf = e ? mannequinClip(e, 'shatter') : pickClip('mq_normal_shatter');
    if (!playClip(buf, e ? e.pos : player.pos, 0.72)) br();
  };
  const step = SFX.step.bind(SFX);
  SFX.step = function () {
    decodeBetaAudio();
    const now = A.ctx ? A.ctx.currentTime : 0;
    if (now - BETA_AUDIO.stepAt < 0.12) return;
    BETA_AUDIO.stepAt = now;
    const buf = BETA_AUDIO.buf['step_' + surfaceAt(player.pos.x, player.pos.z, player.pos.y)];
    if (!playClip(buf, player.pos, 0.28)) step();
  };
}
const _betaTick = typeof updateEnemyAudio === 'function' ? updateEnemyAudio : null;
if (_betaTick) {
  updateEnemyAudio = function (dt) {
    _betaTick(dt);
    updateMannequinLods();
    updateReflectionZone(dt || 0.016);
    for (const o of INTERIOR_PLANES || []) {
      if (o.material && o.material.uniforms) o.material.uniforms.uCam.value.copy(camera.position);
    }
  };
}
hookBetaRuntime();
