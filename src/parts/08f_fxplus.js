// ================= BETA: floor reflection, soft particles, zone reverb, occlusion =================
var FXPLUS_READY = false;
function soundOccluded(pos) {
  if (!pos || typeof losClear !== 'function') return false;
  const eye = new V3(player.pos.x, player.pos.y + 1.55, player.pos.z);
  const src = pos.isVector3 ? pos : new V3(pos.x, pos.y, pos.z);
  return !losClear(eye, src);
}

const REFL = { rt: null, blur: null, mesh: null, cam: null, mat: null };
function ensureReflector() {
  if (REFL.mesh) return;
  const w = Math.max(2, renderer.domElement.width >> 2),
    h = Math.max(2, renderer.domElement.height >> 2);
  REFL.rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true });
  REFL.blur = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
  REFL.cam = new THREE.PerspectiveCamera(75, 1, 0.05, 450);
  REFL.mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      tRefl: { value: REFL.rt.texture },
      uAmt: { value: 0.28 },
      textureMatrix: { value: new THREE.Matrix4() },
    },
    vertexShader:
      'uniform mat4 textureMatrix; varying vec4 vProj; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vProj = textureMatrix * wp; gl_Position = projectionMatrix * viewMatrix * wp; }',
    fragmentShader:
      'uniform sampler2D tRefl; uniform float uAmt; varying vec4 vProj; void main(){ vec2 uv = vProj.xy / max(vProj.w, 1e-4); if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) discard; vec3 c = texture2D(tRefl, uv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c, uAmt * smoothstep(0.02, 0.25, l)); }',
  });
  REFL.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), REFL.mat);
  REFL.mesh.rotation.x = -Math.PI / 2;
  REFL.mesh.renderOrder = 1;
  REFL.mesh.frustumCulled = false;
  scene.add(REFL.mesh);
}
function renderFloorReflection() {
  const high = POST.quality === 0 && POST.reflect !== false && state !== 'intro';
  if (!high) {
    if (REFL.mesh) REFL.mesh.visible = false;
    return;
  }
  ensureReflector();
  const fy = FLOORS[nearFloor(player.pos.y)] || 0;
  REFL.mesh.visible = false;
  REFL.mesh.position.set(player.pos.x, fy + 0.03, player.pos.z);
  REFL.mesh.scale.set(28, 28, 1);
  const cam = REFL.cam;
  cam.aspect = camera.aspect;
  cam.fov = camera.fov;
  cam.updateProjectionMatrix();
  cam.position.copy(camera.position);
  cam.position.y = 2 * fy - camera.position.y;
  cam.quaternion.copy(camera.quaternion);
  cam.rotateX(Math.PI);
  cam.scale.y = -1;
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(REFL.rt);
  renderer.clear();
  renderer.render(scene, cam);
  // slight blur using the existing bloom blur material when post is ready
  if (typeof matBlur !== 'undefined' && matBlur && quadScene) {
    quad.material = matBlur;
    matBlur.uniforms.tIn.value = REFL.rt.texture;
    matBlur.uniforms.uDir.value.set(1.2 / REFL.rt.width, 0);
    renderer.setRenderTarget(REFL.blur);
    renderer.render(quadScene, quadCam);
    REFL.mat.uniforms.tRefl.value = REFL.blur.texture;
  } else REFL.mat.uniforms.tRefl.value = REFL.rt.texture;
  const texMat = new THREE.Matrix4();
  texMat.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  texMat.multiply(cam.projectionMatrix);
  texMat.multiply(cam.matrixWorldInverse);
  REFL.mat.uniforms.textureMatrix.value.copy(texMat);
  renderer.setRenderTarget(prev);
  REFL.mesh.visible = true;
}

function softPoints(mat) {
  if (!mat || mat.userData.softHook) return;
  mat.userData.softHook = true;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.tDepth = { value: null };
    shader.uniforms.uSoft = { value: 0 };
    shader.uniforms.uNear = { value: 0.05 };
    shader.uniforms.uFar = { value: 450 };
    shader.uniforms.uRes = { value: new THREE.Vector2(1, 1) };
    shader.fragmentShader =
      'uniform sampler2D tDepth; uniform float uSoft; uniform float uNear; uniform float uFar; uniform vec2 uRes;\n' +
      shader.fragmentShader.replace(
        'gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
        'float soft=1.0; if(uSoft>0.5){ float sz=texture2D(tDepth, gl_FragCoord.xy/uRes).x; float sceneZ=(2.0*uNear*uFar)/(uFar+uNear-sz*(uFar-uNear)); float partZ=(2.0*uNear*uFar)/(uFar+uNear-gl_FragCoord.z*(uFar-uNear)); soft=clamp((sceneZ-partZ)/1.2,0.0,1.0);} gl_FragColor = vec4( outgoingLight, diffuseColor.a * soft );',
      );
    mat.userData.shader = shader;
  };
  mat.needsUpdate = true;
}
function updateSoftFx(on) {
  if (typeof dust === 'undefined') return;
  softPoints(dust.mat);
  softPoints(smokeFx.mat);
  for (const m of [dust.mat, smokeFx.mat]) {
    const sh = m.userData.shader;
    if (!sh) continue;
    sh.uniforms.uSoft.value = on ? 1 : 0;
    sh.uniforms.tDepth.value = on && rtDepth ? rtDepth.depthTexture : null;
    sh.uniforms.uNear.value = camera.near;
    sh.uniforms.uFar.value = camera.far;
    sh.uniforms.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
  }
}

const ZONE_REV = { ready: false, dry: null, dryG: null, zone: '' };
function ensureZoneReverb() {
  if (ZONE_REV.ready || !A.ctx || !A.revIn || typeof makeIR !== 'function') return;
  ZONE_REV.dry = A.ctx.createConvolver();
  ZONE_REV.dry.buffer = makeIR(A.ctx, 0.7, 2.8, 0.35);
  ZONE_REV.dryG = A.ctx.createGain();
  ZONE_REV.dryG.gain.value = 0;
  ZONE_REV.dry.connect(ZONE_REV.dryG);
  ZONE_REV.dryG.connect(A.master);
  A.revIn.connect(ZONE_REV.dry);
  ZONE_REV.ready = true;
}
function audioZone() {
  const p = player.pos;
  if (p.x <= -76 || Math.abs(p.z) >= 92) return 'store';
  if (p.x >= 44 && p.y < 1.2) return 'carpet';
  return 'atrium';
}
function updateZoneReverb() {
  if (!A.ctx || !A.revG) return;
  ensureZoneReverb();
  if (!ZONE_REV.ready) return;
  const z = audioZone();
  const dry = z !== 'atrium';
  const t = A.ctx.currentTime;
  A.revG.gain.setTargetAtTime(dry ? 0.18 : 0.82, t, 0.35);
  ZONE_REV.dryG.gain.setTargetAtTime(dry ? 0.7 : 0, t, 0.35);
  ZONE_REV.zone = z;
}
FXPLUS_READY = true;
