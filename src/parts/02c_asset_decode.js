// Compact quantized geometry and baked UV helpers for the private-beta asset pack.
function b64bytes(s) {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function decodeCompactGeo(d) {
  const pRaw = new Int16Array(b64bytes(d.p).buffer);
  const nRaw = new Int8Array(b64bytes(d.n).buffer);
  const idx = new Uint16Array(b64bytes(d.i).buffer);
  const nv = d.v,
    pos = new Float32Array(nv * 3),
    nrm = new Float32Array(nv * 3),
    mn = d.mn,
    sc = d.sc;
  for (let i = 0; i < nv; i++) {
    const j = i * 3;
    pos[j] = mn[0] + ((pRaw[j] + 32767) / 65534) * sc[0];
    pos[j + 1] = mn[1] + ((pRaw[j + 1] + 32767) / 65534) * sc[1];
    pos[j + 2] = mn[2] + ((pRaw[j + 2] + 32767) / 65534) * sc[2];
    nrm[j] = nRaw[j] / 127;
    nrm[j + 1] = nRaw[j + 1] / 127;
    nrm[j + 2] = nRaw[j + 2] / 127;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  if (d.u) {
    const uRaw = new Int16Array(b64bytes(d.u).buffer);
    const uv = new Float32Array(nv * 2);
    for (let i = 0; i < nv * 2; i++) uv[i] = (uRaw[i] + 32767) / 65534;
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  return geo;
}
function bakedWeaponUV(key, nv) {
  if (typeof ASSETS === 'undefined') return null;
  const rec = (ASSETS.weaponUV && ASSETS.weaponUV[key]) || (ASSETS.gloveUV && ASSETS.gloveUV[key]);
  if (!rec || rec.v !== nv) return null;
  const raw = new Int16Array(b64bytes(rec.u).buffer);
  if (raw.length < nv * 2) return null;
  const uv = new Float32Array(nv * 2);
  for (let i = 0; i < nv * 2; i++) uv[i] = (raw[i] + 32767) / 65534;
  return uv;
}
function gloveUVKey(side, part) {
  if (typeof ASSETS === 'undefined' || !ASSETS.gloveUV) return '';
  const hand = side === 'R' ? 'glove_right' : 'glove_left';
  const mat = part.m || '';
  const grp = part.grp || mat;
  const tries = [
    hand + ':' + grp + '_' + mat,
    hand + '_' + mat,
    hand + ':' + grp,
    hand + '_' + grp,
    hand + ':' + mat,
  ];
  for (const k of tries) if (ASSETS.gloveUV[k]) return k;
  return '';
}
function texFromPng(b64, srgb) {
  const img = new Image();
  const t = new THREE.Texture(img);
  t.userData.ready = new Promise((resolve) => {
    img.onload = () => {
      t.needsUpdate = true;
      resolve(t);
    };
    img.onerror = () => resolve(t);
  });
  img.src = 'data:image/png;base64,' + b64;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
