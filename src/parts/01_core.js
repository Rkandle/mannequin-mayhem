// ================= CORE: helpers, renderer, post-processing =================
const V3 = THREE.Vector3;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const lerp = (a, b, t) => a + (b - a) * t;
const $ = (id) => document.getElementById(id);
// World gravity in m/s^2: pulls the player, the mannequins and anything else that falls.
const GRAVITY = 18;
// Degenerate triangles left some merged weapon / glove vertices with zero-length normals. three's lit shaders do
// normalize(vNormal), which is NaN for a zero vector on Metal / ANGLE GPUs (SwiftShader quietly returns 0). Repair any zero or
// non-finite normal with an outward fallback so no lit mesh can feed NaN into the HDR target.
function fixNormals(geo) {
  const N = geo && geo.attributes && geo.attributes.normal,
    P = geo && geo.attributes && geo.attributes.position;
  if (!N || !P) return 0;
  let cx = 0,
    cy = 0,
    cz = 0,
    bad = 0;
  for (let i = 0; i < N.count; i++) {
    const x = N.getX(i),
      y = N.getY(i),
      z = N.getZ(i),
      l = x * x + y * y + z * z;
    if (!(l > 1e-10) || !isFinite(l)) bad++;
  }
  if (!bad) return 0;
  for (let i = 0; i < P.count; i++) {
    cx += P.getX(i);
    cy += P.getY(i);
    cz += P.getZ(i);
  }
  cx /= P.count || 1;
  cy /= P.count || 1;
  cz /= P.count || 1;
  for (let i = 0; i < N.count; i++) {
    const x = N.getX(i),
      y = N.getY(i),
      z = N.getZ(i),
      l = x * x + y * y + z * z;
    if (l > 1e-10 && isFinite(l)) continue;
    let dx = P.getX(i) - cx,
      dy = P.getY(i) - cy,
      dz = P.getZ(i) - cz,
      d = Math.hypot(dx, dy, dz);
    if (!(d > 1e-9) || !isFinite(d)) {
      dx = 0;
      dy = 1;
      dz = 0;
      d = 1;
    }
    N.setXYZ(i, dx / d, dy / d, dz / d);
  }
  N.needsUpdate = true;
  return bad;
}
function fixSceneNormals(...roots) {
  const seen = new Set();
  let n = 0;
  for (const r of roots)
    if (r)
      r.traverse((o) => {
        if (o.geometry && !seen.has(o.geometry)) {
          seen.add(o.geometry);
          n += fixNormals(o.geometry);
        }
      });
  return n;
}
{
  const cvn = THREE.BufferGeometry.prototype.computeVertexNormals;
  THREE.BufferGeometry.prototype.computeVertexNormals = function () {
    const r = cvn.apply(this, arguments);
    fixNormals(this);
    return r;
  };
}
// NEON EDITION: shared palette + player preferences (persisted)
const NEON_COLS = [0xff3fb4, 0x3ff0ff, 0xffd84a, 0xa66bff, 0x6dff8a, 0xff8a3a];
const PREF = Object.assign(
  {
    sens: 1,
    vol: 0.85,
    music: 0.8,
    sfx: 1,
    quality: 'auto',
    invertY: false,
    skipIntro: false,
    retro: false,
    difficulty: 'normal',
    padSens: 1,
    rawInput: false,
    haptics: true,
  },
  (() => {
    try {
      // Private beta uses its own prefs key so a local beta file cannot overwrite the live game.
      return JSON.parse(localStorage.getItem('mmneon_beta_prefs') || '{}') || {};
    } catch (e) {
      return {};
    }
  })(),
);
function savePrefs() {
  try {
    localStorage.setItem('mmneon_beta_prefs', JSON.stringify(PREF));
    localStorage.setItem('mmneon_beta_mouse_sens', String(PREF.sens));
    localStorage.setItem('mmneon_beta_pad_sens', String(PREF.padSens == null ? 1 : PREF.padSens));
    localStorage.setItem('mmneon_beta_raw_input', PREF.rawInput ? '1' : '0');
  } catch (e) {}
}
try {
  const ms = localStorage.getItem('mmneon_beta_mouse_sens');
  const ps = localStorage.getItem('mmneon_beta_pad_sens');
  const raw = localStorage.getItem('mmneon_beta_raw_input');
  if (ms != null && ms !== '') PREF.sens = +ms;
  if (ps != null && ps !== '') PREF.padSens = +ps;
  if (raw != null) PREF.rawInput = raw === '1';
} catch (e) {}
const BOOT = { t0: performance.now(), stages: [] };
async function bootYield(msg, pct) {
  const t = performance.now();
  BOOT.stages.push({ msg, ms: +(t - BOOT.t0).toFixed(1) });
  const load = $('loadMsg');
  if (load && msg) load.textContent = msg;
  const bar = document.querySelector('#loading .bar');
  if (bar && pct != null) {
    bar.classList.add('det');
    bar.style.setProperty('--p', pct + '%');
  }
  await new Promise((r) => setTimeout(r, 0));
}

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
const PR = Math.min(window.devicePixelRatio || 1, 1.5);
renderer.setPixelRatio(PR);
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.autoClear = false;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('game').appendChild(renderer.domElement);

const FOG_COL = 0x1c1236;
const scene = new THREE.Scene();
scene.background = new THREE.Color(FOG_COL);
scene.fog = new THREE.Fog(FOG_COL, 30, 220);
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 450);
camera.rotation.order = 'YXZ';
scene.add(camera);

// viewmodel scene (own lights, own camera)
const wScene = new THREE.Scene();
const wCamera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.01, 10);
wScene.add(new THREE.HemisphereLight(0xd8c8ff, 0x2a1838, 0.45));
const wKey = new THREE.DirectionalLight(0xfff0f8, 1.15);
wKey.position.set(0.9, 1.3, 1.3);
wScene.add(wKey);
const wRim = new THREE.DirectionalLight(0xb07aff, 1.4);
wRim.position.set(-1.5, 0.6, -1.0);
wScene.add(wRim);
const wFlash = new THREE.PointLight(0xffa640, 0, 3.5, 1.6);
wFlash.position.set(0.15, -0.05, -0.9);
wScene.add(wFlash);

// ---- post processing (HDR target -> bloom on bright sources -> grade/vignette/grain/CA -> ACES) ----
const POST = { ok: false, on: false, bloom: true, quality: 0, reflect: true, soft: true };
let rtScene, rtB1, rtB2, quadScene, quad, quadCam, matBright, matBlur, matFinal;
const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
// Every post pass sanitises its inputs (NaN / Inf / negative -> 0, HDR capped below the half-float max of 65504) so a single
// bad pixel can never be smeared by the bloom blur into pixelated black blocks on Metal / ANGLE / Firefox / Safari GPUs.
const GLSL_SAN =
  'vec3 san(vec3 c){ float s=c.r+c.g+c.b; if(!(s>=0.0) || !(s<1.5e5) || !(c.r>=0.0) || !(c.g>=0.0) || !(c.b>=0.0)) return vec3(0.); return min(c,vec3(6e4)); }';
const FRAG_BRIGHT = `varying vec2 vUv; uniform sampler2D tIn; uniform vec2 uTexel; uniform float uThr; ${GLSL_SAN}
void main(){ vec3 c=(san(texture2D(tIn,vUv+uTexel*vec2(-1.,-1.)).rgb)+san(texture2D(tIn,vUv+uTexel*vec2(1.,-1.)).rgb)+san(texture2D(tIn,vUv+uTexel*vec2(-1.,1.)).rgb)+san(texture2D(tIn,vUv+uTexel*vec2(1.,1.)).rgb))*.25;
 float l=max(c.r,max(c.g,c.b)); float k=max(l-uThr,0.)/max(l,1e-4); gl_FragColor=vec4(min(c*k,vec3(64.)),1.); }`;
const FRAG_BLUR = `varying vec2 vUv; uniform sampler2D tIn; uniform vec2 uDir; ${GLSL_SAN}
void main(){ vec3 s=texture2D(tIn,vUv).rgb*.2270270270;
 s+=(texture2D(tIn,vUv+uDir*1.3846153846).rgb+texture2D(tIn,vUv-uDir*1.3846153846).rgb)*.3162162162;
 s+=(texture2D(tIn,vUv+uDir*3.2307692308).rgb+texture2D(tIn,vUv-uDir*3.2307692308).rgb)*.0702702703; gl_FragColor=vec4(min(san(s),vec3(64.)),1.); }`;
const FRAG_FINAL = `varying vec2 vUv; uniform sampler2D tScene,tBloom; uniform float uTime,uBloom,uCA,uVig,uGrain,uExp,uRetro; uniform vec2 uRes; ${GLSL_SAN}
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
vec3 RRT(vec3 v){ vec3 a=v*(v+0.0245786)-0.000090537; vec3 b=v*(0.983729*v+0.4329510)+0.238081; return a/b; }
vec3 aces(vec3 c){ const mat3 I=mat3(vec3(0.59719,0.07600,0.02840),vec3(0.35458,0.90834,0.13383),vec3(0.04823,0.01566,0.83777));
 const mat3 O=mat3(vec3(1.60475,-0.10208,-0.00327),vec3(-0.53108,1.10813,-0.07276),vec3(-0.07367,-0.00605,1.07602));
 c*=1./0.6; c=I*c; c=RRT(c); c=O*c; return clamp(c,0.,1.); }
void main(){
 vec2 uv=vUv; vec2 cc=uv-.5; uv=.5+cc*(1.+uRetro*.07*dot(cc,cc));   // retro filter: slight CRT barrel
 vec2 d=uv-.5; float r2=dot(d,d); vec2 off=d*r2*uCA;
 float jit=uRetro*(hash(vec2(floor(uv.y*180.),floor(uTime*24.)))-.5)*.0016; vec2 bl=vec2(uRetro*.0028+jit,0.);   // VHS chroma bleed + line jitter
 vec3 c=san(vec3(texture2D(tScene,uv+off+bl).r,texture2D(tScene,uv+vec2(jit,0.)).g,texture2D(tScene,uv-off-bl).b));
 c+=san(texture2D(tBloom,uv).rgb)*uBloom;
 c*=uExp;
 c*=1.-uVig*smoothstep(.12,.62,r2*1.6);
 c=aces(min(max(c,vec3(0.)),vec3(6e4)));
 float l=dot(c,vec3(.2126,.7152,.0722));
 c=max(mix(vec3(l),c,1.12),vec3(0.));
 c+=vec3(.014,-.004,.024)*(1.-smoothstep(0.,.32,l));
 c*=mix(vec3(1.),vec3(1.03,1.0,1.03),smoothstep(.28,.85,l));
 c=pow(max(c,vec3(1e-6)),vec3(1.03));
 c+=(hash(vUv*uRes+fract(uTime)*91.7)-.5)*uGrain;
 if(uRetro>0.){ float sl=.5+.5*sin(uv.y*uRes.y*1.5708); c*=1.-uRetro*.22*sl; c*=1.-uRetro*.38*smoothstep(.18,.75,r2*2.2);
  c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(1.06,.97,1.1),uRetro*.18); c+=uRetro*(hash(uv*uRes*.5+fract(uTime*7.3)*57.1)-.5)*.07;
  c+=uRetro*.03*smoothstep(.0,.02,fract(uv.y*.7-uTime*.11))*(1.-smoothstep(.02,.05,fract(uv.y*.7-uTime*.11)));
  c*=step(abs(uv.x-.5),.5)*step(abs(uv.y-.5),.5); }
 c=clamp(c,0.,1.);
 c=mix(pow(max(c,vec3(1e-6)),vec3(0.41666))*1.055-0.055,c*12.92,step(c,vec3(0.0031308)));
 gl_FragColor=vec4(clamp(c,0.,1.),1.); }`;
function initPost() {
  try {
    const w = renderer.domElement.width,
      h = renderer.domElement.height;
    rtScene = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      samples: 4,
      depthBuffer: true,
    });
    rtB1 = new THREE.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), {
      type: THREE.HalfFloatType,
      depthBuffer: false,
    });
    rtB2 = rtB1.clone();
    initBloomMips(w, h);
    rtDepth = new THREE.WebGLRenderTarget(Math.max(2, w >> 2), Math.max(2, h >> 2), {
      depthBuffer: true,
      depthTexture: new THREE.DepthTexture(Math.max(2, w >> 2), Math.max(2, h >> 2)),
    });
    quadScene = new THREE.Scene();
    quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
    quad.frustumCulled = false;
    quadScene.add(quad);
    matBright = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG_BRIGHT,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tIn: { value: null },
        uTexel: { value: new THREE.Vector2(1 / w, 1 / h) },
        uThr: { value: 0.82 },
      },
    });
    matBlur = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG_BLUR,
      depthTest: false,
      depthWrite: false,
      uniforms: { tIn: { value: null }, uDir: { value: new THREE.Vector2() } },
    });
    matFinal = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG_FINAL,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tScene: { value: null },
        tBloom: { value: null },
        uTime: { value: 0 },
        uBloom: { value: 0.55 },
        uCA: { value: 0.004 },
        uVig: { value: 0.42 },
        uGrain: { value: 0.016 },
        uExp: { value: 1.35 },
        uRetro: { value: 0 },
        uRes: { value: new THREE.Vector2(w, h) },
      },
    });
    POST.ok = POST.on = true;
  } catch (e) {
    console.warn('post-processing unavailable, falling back', e);
    POST.ok = POST.on = false;
  }
}
let rtDepth = null,
  bloomMips = [];
function initBloomMips(w, h) {
  for (const rt of bloomMips) {
    rt.a.dispose();
    rt.b.dispose();
  }
  bloomMips = [];
  for (let i = 1; i <= 4; i++) {
    const mw = Math.max(2, w >> i),
      mh = Math.max(2, h >> i);
    const opt = { type: THREE.HalfFloatType, depthBuffer: false };
    bloomMips.push({
      a: new THREE.WebGLRenderTarget(mw, mh, opt),
      b: new THREE.WebGLRenderTarget(mw, mh, opt),
    });
  }
}
function bloomLevelCount() {
  if (!POST.bloom) return 0;
  return POST.quality === 0 ? 4 : 2;
}
function blurTarget(src, dstA, dstB) {
  quad.material = matBlur;
  matBlur.uniforms.tIn.value = src.texture;
  matBlur.uniforms.uDir.value.set(1.4 / dstA.width, 0);
  renderer.setRenderTarget(dstB);
  renderer.render(quadScene, quadCam);
  matBlur.uniforms.tIn.value = dstB.texture;
  matBlur.uniforms.uDir.value.set(0, 1.4 / dstA.height);
  renderer.setRenderTarget(dstA);
  renderer.render(quadScene, quadCam);
}
function resizePost() {
  if (!POST.ok) return;
  const w = renderer.domElement.width,
    h = renderer.domElement.height;
  rtScene.setSize(w, h);
  rtB1.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2));
  rtB2.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2));
  initBloomMips(w, h);
  if (rtDepth) {
    rtDepth.setSize(Math.max(2, w >> 2), Math.max(2, h >> 2));
    if (rtDepth.depthTexture) rtDepth.depthTexture.needsUpdate = true;
  }
  matBright.uniforms.uTexel.value.set(1 / w, 1 / h);
  matFinal.uniforms.uRes.value.set(w, h);
}
let drawWeapon = false,
  showcase = false;
function renderFrame(time) {
  if (typeof distCull === 'function') distCull();
  if (POST.on) {
    if (POST.soft && POST.quality === 0 && rtDepth && typeof FXPLUS_READY !== 'undefined' && FXPLUS_READY) {
      updateSoftFx(true);
      renderer.setRenderTarget(rtDepth);
      renderer.clear();
      renderer.render(scene, camera);
    } else if (typeof FXPLUS_READY !== 'undefined' && FXPLUS_READY) updateSoftFx(false);
    if (typeof FXPLUS_READY !== 'undefined' && FXPLUS_READY && typeof renderFloorReflection === 'function')
      renderFloorReflection();
    renderer.setRenderTarget(rtScene);
    renderer.clear();
    if (!showcase) renderer.render(scene, camera);
    if (drawWeapon) {
      renderer.clearDepth();
      renderer.render(wScene, wCamera);
    }
    if (POST.bloom) {
      const levels = bloomLevelCount();
      quad.material = matBright;
      matBright.uniforms.tIn.value = rtScene.texture;
      renderer.setRenderTarget(bloomMips[0].a);
      renderer.render(quadScene, quadCam);
      blurTarget(bloomMips[0].a, bloomMips[0].a, bloomMips[0].b);
      for (let i = 1; i < levels; i++) {
        quad.material = matBlur;
        matBlur.uniforms.tIn.value = bloomMips[i - 1].a.texture;
        matBlur.uniforms.uDir.value.set(1 / bloomMips[i].a.width, 0);
        renderer.setRenderTarget(bloomMips[i].a);
        renderer.render(quadScene, quadCam);
        blurTarget(bloomMips[i].a, bloomMips[i].a, bloomMips[i].b);
      }
      // Upsample coarser mips back onto the finest bloom target.
      for (let i = levels - 1; i > 0; i--) {
        quad.material = matBlur;
        matBlur.uniforms.tIn.value = bloomMips[i].a.texture;
        matBlur.uniforms.uDir.value.set(1.2 / bloomMips[i - 1].a.width, 0);
        renderer.setRenderTarget(bloomMips[i - 1].b);
        renderer.render(quadScene, quadCam);
        matBlur.uniforms.tIn.value = bloomMips[i - 1].b.texture;
        matBlur.uniforms.uDir.value.set(0, 1.2 / bloomMips[i - 1].a.height);
        renderer.setRenderTarget(bloomMips[i - 1].a);
        renderer.render(quadScene, quadCam);
      }
      quad.material = matBlur;
      matBlur.uniforms.tIn.value = bloomMips[0].a.texture;
      renderer.setRenderTarget(rtB1);
      renderer.render(quadScene, quadCam);
    }
    quad.material = matFinal;
    const u = matFinal.uniforms;
    u.tScene.value = rtScene.texture;
    u.tBloom.value = rtB1.texture;
    u.uTime.value = time;
    u.uBloom.value = POST.bloom ? 0.9 : 0;
    u.uRetro.value = PREF.retro ? 1 : 0;
    renderer.setRenderTarget(null);
    renderer.render(quadScene, quadCam);
  } else {
    renderer.setRenderTarget(null);
    renderer.clear();
    if (!showcase) renderer.render(scene, camera);
    if (drawWeapon) {
      renderer.clearDepth();
      renderer.render(wScene, wCamera);
    }
  }
}
addEventListener('resize', () => {
  camera.aspect = wCamera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  wCamera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  resizePost();
});
initPost();
const MAX_ANISO = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
