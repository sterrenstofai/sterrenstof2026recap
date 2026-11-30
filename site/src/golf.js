// De golf: een echte 3D-scène in three.js.
// Golf, zee, boot, vijf astronauten, berg en zon zijn geometrie met
// eigen shaders (vlakke houtsnedekleuren). Een nabewerking tekent
// inktlijnen langs dieptesprongen en legt papierkorrel over het beeld.
import * as THREE from 'three';
import { waveCrestTexture, waveFaceTexture } from './textures.js';

const hex = (h) => {
  const c = new THREE.Color().setHex(h, THREE.LinearSRGBColorSpace); // ongewijzigd
  return new THREE.Vector3(c.r, c.g, c.b);
};

const PAL = {
  inkt: 0x101b33,
  creme: 0xf1e6cb,
  schaduw: 0xa9b8cc,
  pruis: 0x1d3c78,
  lucht: 0x1f3f7a,
  luchtTop: 0x172f60,
  horizon: 0x3a62a0,
  zeeDiep: 0x183668,
  zeeLicht: 0x2f5c9c,
  hout: 0x8a4f2c,
  houtDonker: 0x5a311c,
  rood: 0xec534d,
  goud: 0xd8b25a,
  berg: 0x6f93c6,
  bergSchaduw: 0x4f75ad,
};

const FOG = { near: 60, far: 260, color: hex(PAL.horizon) };

/* ------------------------------------------------------------------ */
/* Shaders                                                             */
/* ------------------------------------------------------------------ */

const fogChunk = /* glsl */ `
  uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar;
  vec3 applyFog(vec3 col, float dist) {
    return mix(col, uFogColor, smoothstep(uFogNear, uFogFar, dist));
  }
`;
const fogUniforms = () => ({
  uFogColor: { value: FOG.color },
  uFogNear: { value: FOG.near },
  uFogFar: { value: FOG.far },
});

function toonMaterial({ lit, shade, stripe = 0, stripeColor = PAL.inkt, side = THREE.FrontSide, fog = true }) {
  return new THREE.ShaderMaterial({
    side,
    uniforms: {
      uLit: { value: hex(lit) },
      uShade: { value: hex(shade) },
      uStripe: { value: stripe },
      uStripeColor: { value: hex(stripeColor) },
      uLight: { value: new THREE.Vector3(0.55, 0.75, 0.35).normalize() },
      uUseFog: { value: fog ? 1 : 0 },
      ...fogUniforms(),
    },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vW; varying vec3 vL;
      void main() {
        vL = position;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLit, uShade, uStripeColor, uLight; uniform float uStripe, uUseFog;
      varying vec3 vN; varying vec3 vW; varying vec3 vL;
      ${fogChunk}
      void main() {
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        float l = dot(n, uLight);
        vec3 col = mix(uShade, uLit, smoothstep(0.02, 0.09, l));
        if (uStripe > 0.0) {
          float f = abs(fract(vL.y * uStripe) - 0.5);
          float line = 1.0 - smoothstep(0.0, fwidth(vL.y * uStripe) * 1.2, f - 0.44);
          col = mix(col, uStripeColor, line * 0.75);
        }
        if (uUseFog > 0.5) col = applyFog(col, distance(vW, cameraPosition));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

// Inverted hull: een iets opgeblazen kopie van de achterkant in inkt,
// met een dikte die op het scherm constant blijft.
function outlineMaterial(width = 0.0021) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uWidth: { value: width }, uInk: { value: hex(PAL.inkt) } },
    vertexShader: /* glsl */ `
      uniform float uWidth;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        mv.xyz += n * uWidth * -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uInk;
      void main() { gl_FragColor = vec4(uInk, 1.0); }`,
  });
}

function waveMaterial(map) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: map },
      uRepeat: { value: map.repeat.y },
      uLight: { value: new THREE.Vector3(0.4, 0.8, 0.45).normalize() },
      ...fogUniforms(),
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vW; varying vec3 vN;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform float uRepeat; uniform vec3 uLight;
      varying vec2 vUv; varying vec3 vW; varying vec3 vN;
      ${fogChunk}
      void main() {
        vec4 t = texture2D(uMap, vec2(vUv.x, vUv.y * uRepeat));
        if (t.a < 0.5) discard;
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        float l = dot(n, uLight);
        // vlak gedrukt, met één schaduwtoon voor de vorm
        vec3 col = t.rgb * mix(0.78, 1.0, smoothstep(-0.15, 0.05, l));
        col = applyFog(col, distance(vW, cameraPosition));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

const seaWaves = /* glsl */ `
  float waves(vec2 p, float t) {
    float h = 0.0;
    h += sin(p.x * 0.16 + t * 0.9) * 0.35;
    h += sin(p.y * 0.22 - t * 0.7 + p.x * 0.05) * 0.25;
    h += sin((p.x + p.y) * 0.41 + t * 1.4) * 0.12;
    h += sin((p.x * 0.8 - p.y) * 0.73 - t * 1.9) * 0.06;
    return h;
  }
`;

function seaMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: hex(PAL.zeeDiep) },
      uLightC: { value: hex(PAL.zeeLicht) },
      uFoam: { value: hex(PAL.creme) },
      uInk: { value: hex(PAL.inkt) },
      ...fogUniforms(),
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying float vH; varying vec3 vW;
      ${seaWaves}
      void main() {
        vec3 p = position;
        vec4 w = modelMatrix * vec4(p, 1.0);
        float h = waves(w.xz, uTime);
        w.y += h;
        vH = h;
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uDeep, uLightC, uFoam, uInk; uniform float uTime;
      varying float vH; varying vec3 vW;
      ${fogChunk}
      ${seaWaves}
      void main() {
        float d = distance(vW, cameraPosition);
        float vH = waves(vW.xz, uTime);
        vec3 col = mix(uDeep, uLightC, smoothstep(0.05, 0.35, vH));
        // hoogtelijnen als gesneden schuimlijnen op de toppen
        float k = vH * 6.0;
        float px = abs(fract(k) - 0.5) / max(fwidth(k), 1e-4);
        float line = 1.0 - smoothstep(0.7, 1.6, px);
        float onCrest = smoothstep(0.02, 0.3, vH);
        col = mix(col, uFoam, line * onCrest * 0.9 * (1.0 - smoothstep(40.0, 160.0, d)));
        float px2 = abs(fract(k + 0.5) - 0.5) / max(fwidth(k), 1e-4);
        float trough = 1.0 - smoothstep(0.5, 1.3, px2);
        col = mix(col, uLightC, trough * (1.0 - onCrest) * 0.8 * (1.0 - smoothstep(20.0, 110.0, d)));
        col = applyFog(col, d);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uTop: { value: hex(PAL.luchtTop) }, uMid: { value: hex(PAL.lucht) }, uHor: { value: hex(PAL.horizon) } },
    vertexShader: /* glsl */ `
      varying vec3 vD;
      void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop, uMid, uHor; varying vec3 vD;
      void main() {
        float y = vD.y;
        vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.12, y));
        col = mix(col, uTop, smoothstep(0.25, 0.9, y));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

function starMaterial(dpr) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uDpr: { value: dpr }, uScale: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aSize; attribute float aSeed; attribute vec3 aColor;
      uniform float uTime, uDpr, uScale;
      varying vec3 vC; varying float vSeed; varying float vA;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.75 + 0.25 * sin(uTime * (0.6 + aSeed) + aSeed * 40.0);
        gl_PointSize = aSize * uDpr * uScale * tw * clamp(30.0 / -mv.z, 0.35, 2.2);
        vC = aColor; vSeed = aSeed; vA = tw;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC; varying float vSeed; varying float vA;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float r = length(p);
        float a;
        if (vSeed > 0.93) {
          // vierpuntige ster
          float s = abs(p.x) * abs(p.y) * 60.0 + r * 1.6;
          a = 1.0 - smoothstep(0.32, 0.4, s);
        } else {
          a = 1.0 - smoothstep(0.38, 0.5, r);
        }
        if (a < 0.02) discard;
        gl_FragColor = vec4(vC, a);
      }`,
  });
}

function sunMaterial() {
  return new THREE.ShaderMaterial({
    depthWrite: false,
    uniforms: { uC: { value: hex(PAL.rood) } },
    vertexShader: /* glsl */ `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 uC; void main(){ gl_FragColor = vec4(uC, 1.0); }`,
  });
}

function snowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBody: { value: hex(PAL.berg) },
      uShade: { value: hex(PAL.bergSchaduw) },
      uSnow: { value: hex(PAL.creme) },
      uTopY: { value: 1 },
      uLight: { value: new THREE.Vector3(0.6, 0.6, 0.5).normalize() },
      ...fogUniforms(),
    },
    vertexShader: /* glsl */ `
      varying vec3 vL; varying vec3 vW; varying vec3 vN;
      void main(){ vL = position; vec4 w = modelMatrix*vec4(position,1.0); vW=w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uBody, uShade, uSnow, uLight; uniform float uTopY;
      varying vec3 vL; varying vec3 vW; varying vec3 vN;
      ${fogChunk}
      void main(){
        float ang = atan(vL.z, vL.x);
        float edge = uTopY * (0.62 + 0.08 * sin(ang * 9.0) + 0.05 * sin(ang * 23.0 + 1.3));
        vec3 col = mix(uShade, uBody, step(0.0, dot(normalize(vN), uLight)));
        float snow = step(edge, vL.y);
        // sneeuwgeulen
        float gull = step(0.86, fract(ang * 4.0)) * step(edge - uTopY * 0.18, vL.y);
        col = mix(col, uSnow, max(snow, gull * 0.9));
        col = applyFog(col, distance(vW, cameraPosition) * 0.55);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

const postVert = /* glsl */ `
  varying vec2 vUv;
  void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const postFrag = /* glsl */ `
  uniform sampler2D tColor; uniform sampler2D tDepth;
  uniform vec2 uRes; uniform float uNear, uFar, uTime, uLine, uFade;
  uniform vec3 uInk, uPaper;
  varying vec2 vUv;
  float invDepth(vec2 uv) {
    float d = texture2D(tDepth, uv).x;
    float z = d * 2.0 - 1.0;
    float lin = (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
    return 1.0 / lin;
  }
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y); }
  void main(){
    vec2 px = uLine / uRes;
    float c = invDepth(vUv);
    float l = invDepth(vUv - vec2(px.x, 0.0)), r = invDepth(vUv + vec2(px.x, 0.0));
    float d = invDepth(vUv - vec2(0.0, px.y)), u = invDepth(vUv + vec2(0.0, px.y));
    // tweede afgeleide van 1/z: nul op vlakken, groot op randen
    float lap = (abs(l + r - 2.0 * c) + abs(u + d - 2.0 * c)) / max(c, 1e-4);
    float sil = max(abs(l - r), abs(u - d)) / max(c, 1e-4);
    float edge = smoothstep(0.05, 0.12, lap) * smoothstep(0.02, 0.06, sil);
    // dunner en lichter in de verte
    edge *= mix(1.0, 0.35, smoothstep(0.02, 0.004, c));

    vec3 col = texture2D(tColor, vUv).rgb;
    // inkt is nooit helemaal egaal
    float inkN = noise(gl_FragCoord.xy * 0.35);
    col = mix(col, uInk, edge * (0.78 + 0.22 * inkN));

    // papierkorrel en vezels
    float g = hash(floor(gl_FragCoord.xy) + floor(uTime * 8.0)) - 0.5;
    float fib = noise(gl_FragCoord.xy * vec2(0.02, 0.18)) - 0.5;
    float blot = noise(gl_FragCoord.xy * 0.006) - 0.5;
    col *= 1.0 + g * 0.07 + fib * 0.05 + blot * 0.06;
    // licht verloop naar de randen, zoals een afdruk
    vec2 q = vUv - 0.5;
    col *= 1.0 - dot(q, q) * 0.22;
    col = mix(uPaper, col, uFade);
    gl_FragColor = vec4(col, 1.0);
  }`;

/* ------------------------------------------------------------------ */
/* Geometrie                                                           */
/* ------------------------------------------------------------------ */

// Profielen van de golf, in (x, y). "rijzen" en "breken" worden gemengd.
// De kuif hangt naar voren en de klauwen wijzen omlaag, zoals bij Hokusai.
const CREST_RISE = [[-22, -0.8], [-15, 1.2], [-10, 3.6], [-6, 6.4], [-2.5, 8.6], [1, 9.6], [4, 9.4], [6, 8.4], [7, 7.2], [7.2, 6.2]];
const CREST_BREAK = [[-22, -0.8], [-15, 1.5], [-10, 4.5], [-6, 8], [-2.5, 10.6], [1.5, 11.6], [5, 11], [7.6, 9.4], [8.8, 7.6], [8.9, 6.0]];
// De holle voorkant: van de trog omhoog, onder de kuif door.
const FACE_RISE = [[13, -0.8], [9, 0.2], [6, 1.3], [4.3, 3.1], [3.8, 5.2], [4.3, 6.9], [5.6, 8.0], [6.8, 8.2]];
const FACE_BREAK = [[14, -0.8], [9.6, 0.2], [6.4, 1.5], [4.4, 3.5], [3.7, 5.8], [4.4, 7.8], [6.0, 9.0], [7.4, 9.1]];

const Z0 = -44, Z1 = 34, ZC = -2, ZW = 22;
const heightAt = (z) => 0.2 + 0.8 * Math.exp(-Math.pow((z - ZC) / ZW, 2));

function lerpPts(a, b, t) {
  return a.map((p, i) => new THREE.Vector2(p[0] + (b[i][0] - p[0]) * t, p[1] + (b[i][1] - p[1]) * t));
}

class WaveSheet {
  constructor(rise, brk, material, nu, nz, lipWobble) {
    this.rise = rise; this.brk = brk; this.nu = nu; this.nz = nz; this.lip = lipWobble;
    const g = new THREE.BufferGeometry();
    const count = (nu + 1) * (nz + 1);
    this.pos = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const idx = [];
    for (let j = 0; j <= nz; j++) {
      for (let i = 0; i <= nu; i++) {
        const k = j * (nu + 1) + i;
        uv[k * 2] = i / nu;
        uv[k * 2 + 1] = j / nz;
        if (i < nu && j < nz) {
          const a = k, b = k + 1, c = k + nu + 1, d = k + nu + 2;
          idx.push(a, c, b, b, c, d);
        }
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.geo = g;
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.curve = new THREE.SplineCurve(lerpPts(rise, brk, 0));
  }

  update(breakT, time) {
    this.curve.points = lerpPts(this.rise, this.brk, breakT);
    this.curve.arcLengthDivisions = 240;
    this.curve.updateArcLengths();
    const pts = this.curve.getSpacedPoints(this.nu);
    const { nu, nz, pos } = this;
    for (let j = 0; j <= nz; j++) {
      const z = Z0 + (Z1 - Z0) * (j / nz);
      // hoogte langs de golf: hoog in het midden, aflopend naar de uiteinden
      const s = heightAt(z);
      const xo = -0.01 * (z - ZC) * (z - ZC) + Math.sin(z * 0.21 + time * 0.3) * 0.5;
      for (let i = 0; i <= nu; i++) {
        const p = pts[i];
        const u = i / nu;
        let x = p.x * s + xo;
        let y = p.y * s;
        if (this.lip && u > 0.7) {
          const w = (u - 0.7) / 0.3;
          const n = Math.sin(z * 0.9 + time * 0.8) * 0.5 + Math.sin(z * 2.3 - time * 1.3) * 0.25;
          x += n * w * w * 0.9 * s;
          y += Math.cos(z * 1.1 + time) * w * w * 0.35 * s;
        }
        const k = (j * (nu + 1) + i) * 3;
        pos[k] = x;
        pos[k + 1] = y < -0.8 ? -0.8 : y;
        pos[k + 2] = z;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}

function inked(group, geo, mat, outline, { pos, rot, scale } = {}) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(...pos);
  if (rot) m.rotation.set(...rot);
  if (scale) m.scale.set(...scale);
  group.add(m);
  if (outline) {
    const o = new THREE.Mesh(geo, outline);
    o.position.copy(m.position); o.rotation.copy(m.rotation); o.scale.copy(m.scale);
    group.add(o);
  }
  return m;
}

function capsuleBetween(a, b, r) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const g = new THREE.CapsuleGeometry(r, Math.max(0.001, len), 6, 12);
  const m = new THREE.Mesh(g);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

function makeAstronaut(mats) {
  const { suit, visor, patch, outline } = mats;
  const root = new THREE.Group();
  const add = (mesh, mat, ol = true) => {
    mesh.material = mat;
    root.add(mesh);
    if (ol) {
      const o = new THREE.Mesh(mesh.geometry, outline);
      o.position.copy(mesh.position); o.quaternion.copy(mesh.quaternion); o.scale.copy(mesh.scale);
      root.add(o);
    }
    return mesh;
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // benen (zittend, knieën omhoog, voeten op de bodem)
  for (const z of [-0.14, 0.14]) {
    add(capsuleBetween(V(0, 0.32, z), V(0.48, 0.5, z), 0.105), suit);
    add(capsuleBetween(V(0.48, 0.5, z), V(0.58, 0.02, z), 0.095), suit);
    const boot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8));
    boot.position.set(0.64, 0.02, z); boot.scale.set(1.5, 0.75, 1);
    add(boot, suit);
  }

  // bovenlijf in een eigen groep, zodat het kan meebewegen met de haal
  const upper = new THREE.Group();
  upper.position.set(0, 0.34, 0);
  root.add(upper);
  const addU = (mesh, mat, ol = true) => {
    mesh.material = mat;
    upper.add(mesh);
    if (ol) {
      const o = new THREE.Mesh(mesh.geometry, outline);
      o.position.copy(mesh.position); o.quaternion.copy(mesh.quaternion); o.scale.copy(mesh.scale);
      upper.add(o);
    }
    return mesh;
  };
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.5, 6, 14));
  torso.position.set(0, 0.42, 0); torso.scale.set(0.9, 1, 1.12);
  addU(torso, suit);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 8, 20));
  collar.position.set(0.02, 0.86, 0); collar.rotation.set(Math.PI / 2, 0, 0.12);
  addU(collar, suit);
  // helm met een echte opening aan de voorkant; daarachter het zwarte vizier
  const helmGeo = new THREE.SphereGeometry(0.28, 28, 20, 0, Math.PI * 2, 0.98, Math.PI - 0.98);
  helmGeo.rotateZ(-Math.PI / 2 - 0.12); // opening naar voren, iets omlaag
  const helmet = new THREE.Mesh(helmGeo);
  helmet.position.set(0.04, 1.07, 0);
  addU(helmet, suit);
  const vis = new THREE.Mesh(new THREE.SphereGeometry(0.262, 24, 18));
  vis.position.set(0.05, 1.07, 0);
  addU(vis, visor, false);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 12));
  knob.position.set(0.02, 1.04, 0.27); knob.rotation.set(Math.PI / 2, 0, 0);
  addU(knob, suit);

  // armen naar de handgreep van de riem (aan de kant van de kijker)
  const shoulderNear = V(0.02, 0.7, 0.24), shoulderFar = V(0.02, 0.7, -0.24);
  const hand = V(0.5, 0.42, 0.12);
  for (const sh of [shoulderNear, shoulderFar]) {
    const elbow = V(0.28, 0.5, sh.z * 0.95);
    addU(capsuleBetween(sh, elbow, 0.085), suit);
    addU(capsuleBetween(elbow, V(hand.x, hand.y, sh.z > 0 ? 0.16 : 0.06), 0.075), suit);
  }
  const glove = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8));
  glove.position.copy(hand);
  addU(glove, suit);
  // rood vierkant embleem op de bovenarm
  const p = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.02));
  p.position.set(0.1, 0.62, 0.315); p.rotation.set(0, 0.15, -0.55);
  addU(p, patch, false);

  return { root, upper, handLocal: hand.clone() };
}

function makeBoat(mats) {
  const { wood, woodIn, outline } = mats;
  const g = new THREE.Group();
  const L = 8.2, B = 0.95, D = 0.72;
  const nl = 48, nc = 16;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= nl; i++) {
    const t = i / nl * 2 - 1; // -1 achter, 1 voor
    const w = B * Math.pow(1 - Math.pow(Math.abs(t), 2.4), 0.55);
    const sheer = D + 0.32 * Math.pow(Math.abs(t), 3) + (t > 0 ? 0.12 * Math.pow(t, 4) : 0);
    for (let j = 0; j <= nc; j++) {
      const a = Math.PI * (j / nc); // 0..pi, halve doorsnede
      const z = Math.cos(a) * w;
      const y = sheer - Math.sin(a) * (sheer * (0.4 + 0.6 * (1 - Math.abs(t) * 0.3)));
      pos.push(t * L / 2, y, z);
      uv.push(i / nl, j / nc);
      if (i < nl && j < nc) {
        const k = i * (nc + 1) + j;
        idx.push(k, k + nc + 1, k + 1, k + 1, k + nc + 1, k + nc + 2);
      }
    }
  }
  const hull = new THREE.BufferGeometry();
  hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  hull.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  hull.setIndex(idx);
  hull.computeVertexNormals();
  g.add(new THREE.Mesh(hull, wood));

  // dolboord: een buis langs de rand, met contour
  const rim = [];
  for (const side of [1, -1]) {
    const pts = [];
    for (let i = 0; i <= nl; i++) {
      const t = i / nl * 2 - 1;
      const w = B * Math.pow(1 - Math.pow(Math.abs(t), 2.4), 0.55);
      const sheer = D + 0.32 * Math.pow(Math.abs(t), 3) + (t > 0 ? 0.12 * Math.pow(t, 4) : 0);
      pts.push(new THREE.Vector3(t * L / 2, sheer, w * side));
    }
    rim.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.045, 6));
  }
  for (const r of rim) inked(g, r, mats.rim, outline);
  // banken
  for (let k = 0; k < 5; k++) {
    const x = -2.6 + k * 1.3;
    inked(g, new THREE.BoxGeometry(0.22, 0.05, 1.5), mats.rim, null, { pos: [x - 0.05, 0.36, 0] });
  }
  return g;
}

/* ------------------------------------------------------------------ */
/* Scène                                                               */
/* ------------------------------------------------------------------ */

export function createGolf(canvas, { small = false, reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // kleuren in de shaders zijn al sRGB
  const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.75 : 2);
  renderer.setPixelRatio(dpr);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 700);

  // render target met diepte, voor de inktlijnen
  const depthTex = new THREE.DepthTexture(1, 1);
  depthTex.type = THREE.UnsignedIntType;
  const rt = new THREE.WebGLRenderTarget(1, 1, { samples: small ? 2 : 4, depthTexture: depthTex, type: THREE.UnsignedByteType });

  const postScene = new THREE.Scene();
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMat = new THREE.ShaderMaterial({
    uniforms: {
      tColor: { value: rt.texture },
      tDepth: { value: depthTex },
      uRes: { value: new THREE.Vector2(1, 1) },
      uNear: { value: camera.near },
      uFar: { value: camera.far },
      uTime: { value: 0 },
      uLine: { value: 1.3 * dpr },
      uFade: { value: 1 },
      uInk: { value: hex(PAL.inkt) },
      uPaper: { value: hex(0xf3ead6) },
    },
    vertexShader: postVert,
    fragmentShader: postFrag,
    depthTest: false,
    depthWrite: false,
  });
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  postScene.add(new THREE.Mesh(tri, postMat));

  // lucht
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), skyMaterial()));

  // sterren: een volume, zodat ze verschuiven als de camera daalt
  const starCount = small ? 900 : 1600;
  const sp = new Float32Array(starCount * 3), ss = new Float32Array(starCount), sd = new Float32Array(starCount), sc = new Float32Array(starCount * 3);
  const gold = hex(PAL.goud), creme = hex(PAL.creme);
  let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < starCount; i++) {
    sp[i * 3] = -160 + rnd() * 320;
    sp[i * 3 + 1] = 10 + Math.pow(rnd(), 0.8) * 110;
    sp[i * 3 + 2] = -260 + rnd() * 250;
    ss[i] = 3 + Math.pow(rnd(), 3) * 9;
    sd[i] = rnd();
    const c = rnd() < 0.82 ? gold : creme;
    sc[i * 3] = c.x; sc[i * 3 + 1] = c.y; sc[i * 3 + 2] = c.z;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(ss, 1));
  starGeo.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(sc, 3));
  const starMat = starMaterial(dpr);
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  scene.add(stars);

  // nevel van goud boven de golf, zoals in de prent
  const sprayCount = small ? 260 : 480;
  const pp = new Float32Array(sprayCount * 3), ps = new Float32Array(sprayCount), pd = new Float32Array(sprayCount), pc = new Float32Array(sprayCount * 3);
  for (let i = 0; i < sprayCount; i++) {
    const t = rnd();
    const z = -26 + rnd() * 30;
    const s = heightAt(z);
    pp[i * 3] = (7 + t * 16 + (rnd() - 0.5) * 4) * (0.6 + s * 0.4) - 0.01 * (z - ZC) * (z - ZC);
    pp[i * 3 + 1] = (11.5 - t * 6 + (rnd() - 0.5) * 4 * (1 - t * 0.5)) * s + 1;
    pp[i * 3 + 2] = z;
    ps[i] = 2 + Math.pow(rnd(), 2) * 5;
    pd[i] = rnd() * 0.9;
    const c = rnd() < 0.9 ? gold : creme;
    pc[i * 3] = c.x; pc[i * 3 + 1] = c.y; pc[i * 3 + 2] = c.z;
  }
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  sprayGeo.setAttribute('aSize', new THREE.BufferAttribute(ps, 1));
  sprayGeo.setAttribute('aSeed', new THREE.BufferAttribute(pd, 1));
  sprayGeo.setAttribute('aColor', new THREE.BufferAttribute(pc, 3));
  const spray = new THREE.Points(sprayGeo, starMat);
  spray.frustumCulled = false;
  scene.add(spray);

  // zee
  const seaMat = seaMaterial();
  const seg = small ? 160 : 240;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900, seg, seg), seaMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, -0.2, -300);
  scene.add(sea);

  // golf
  const crestTex = waveCrestTexture(small);
  const faceTex = waveFaceTexture(small);
  const crest = new WaveSheet(CREST_RISE, CREST_BREAK, waveMaterial(crestTex), small ? 110 : 160, small ? 60 : 90, true);
  const face = new WaveSheet(FACE_RISE, FACE_BREAK, waveMaterial(faceTex), small ? 40 : 60, small ? 60 : 90, false);
  scene.add(crest.mesh, face.mesh);

  // berg en zon, klein en stil in de verte
  const mountain = new THREE.Group();
  const mGeo = new THREE.ConeGeometry(30, 16, 64, 1, true);
  mGeo.translate(0, 8, 0);
  const mMat = snowMaterial();
  mMat.uniforms.uTopY.value = 16;
  inked(mountain, mGeo, mMat, null);
  mountain.position.set(-27, -1, -240);
  mountain.scale.set(1, 1, 0.6);
  scene.add(mountain);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(8.5, 64), sunMaterial());
  sun.position.set(-17, 17, -330);
  scene.add(sun);

  // boot met bemanning
  const outline = outlineMaterial();
  const mats = {
    suit: toonMaterial({ lit: PAL.creme, shade: PAL.schaduw, side: THREE.DoubleSide }),
    visor: toonMaterial({ lit: 0x0b1222, shade: 0x05080f }),
    patch: toonMaterial({ lit: PAL.rood, shade: 0xb83b36 }),
    wood: toonMaterial({ lit: PAL.hout, shade: 0x70401f, stripe: 7, side: THREE.DoubleSide }),
    woodIn: toonMaterial({ lit: 0x6f3d22, shade: PAL.houtDonker, stripe: 7, side: THREE.BackSide }),
    rim: toonMaterial({ lit: 0x9b5a32, shade: PAL.houtDonker }),
    oar: toonMaterial({ lit: 0xa8683b, shade: PAL.houtDonker }),
    outline,
  };
  const boat = new THREE.Group();
  boat.add(makeBoat(mats));
  const crew = [];
  const oarGeo = new THREE.CylinderGeometry(0.035, 0.035, 1, 6);
  oarGeo.translate(0, 0.5, 0);
  oarGeo.rotateX(Math.PI / 2); // langs +z, van 0 tot 1
  const bladeGeo = new THREE.BoxGeometry(0.06, 0.26, 0.7);
  for (let k = 0; k < 5; k++) {
    const a = makeAstronaut(mats);
    a.root.position.set(-2.75 + k * 1.3, 0.38, 0);
    a.root.scale.setScalar(1.05);
    boat.add(a.root);
    const oar = new THREE.Group();
    inked(oar, oarGeo, mats.oar, outline);
    const blade = inked(oar, bladeGeo, mats.oar, null, { pos: [0, 0, 1] });
    boat.add(oar);
    crew.push({ ...a, oar, blade, pivot: new THREE.Vector3(-2.75 + k * 1.3 - 0.25, 0.8, 0.95) });
  }
  boat.position.set(14, 0.1, 13);
  boat.rotation.y = 0.1;
  boat.scale.setScalar(1.25);
  scene.add(boat);

  /* ---------------- camera ---------------- */
  const state = { intro: reduced ? 1 : 0, scroll: 0, time: 0, aspect: 1 };
  const tmp = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function shots() {
    const portrait = state.aspect < 0.9;
    if (portrait) {
      return {
        fov: 56,
        start: { pos: [14, 66, 44], look: [8, 74, -60] },
        rest: { pos: [21, 2.6, 44], look: [8.5, 7.6, -2] },
        end: { pos: [20, 1.8, 34], look: [8, 8.8, -2] },
      };
    }
    return {
      fov: 34,
      start: { pos: [22, 62, 50], look: [12, 68, -60] },
      rest: { pos: [27, 3, 40], look: [7.5, 6.8, -2] },
      end: { pos: [25, 2, 30], look: [7, 8, -2] },
    };
  }

  function placeCamera() {
    const s = shots();
    const a = easeIO(state.intro);
    const b = ease(state.scroll);
    for (let i = 0; i < 3; i++) {
      const p = lerp(s.start.pos[i], s.rest.pos[i], a);
      const l = lerp(s.start.look[i], s.rest.look[i], i === 1 ? Math.pow(a, 0.7) : a);
      tmp.pos.setComponent(i, lerp(p, s.end.pos[i], b));
      tmp.look.setComponent(i, lerp(l, s.end.look[i], b));
    }
    // zachte deining van de camera, alsof je zelf op het water ligt
    if (!reduced) {
      tmp.pos.y += Math.sin(state.time * 0.7) * 0.12 * a;
      tmp.look.y += Math.sin(state.time * 0.55 + 1) * 0.1 * a;
    }
    camera.fov = s.fov;
    camera.position.copy(tmp.pos);
    camera.lookAt(tmp.look);
    camera.updateProjectionMatrix();
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    state.aspect = w / h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    rt.setSize(Math.floor(w * dpr), Math.floor(h * dpr));
    postMat.uniforms.uRes.value.set(w * dpr, h * dpr);
    starMat.uniforms.uScale.value = Math.min(1.4, Math.max(0.7, h / 900));
    render(0);
  }

  const pivotW = new THREE.Vector3(), handW = new THREE.Vector3();
  function animateCrew(t) {
    const cycle = reduced ? 0.4 : t * 2.1;
    crew.forEach((c, k) => {
      const ph = cycle; // de bemanning roeit in maat
      const lean = Math.sin(ph) * 0.32 - 0.05;
      c.upper.rotation.z = lean;
      c.upper.updateMatrixWorld(true);
      // riem: van de handgreep, door de dol, het water in
      handW.copy(c.handLocal);
      c.upper.localToWorld(handW);
      boat.worldToLocal(handW);
      pivotW.copy(c.pivot);
      pivotW.y += Math.max(0, Math.cos(ph)) * 0.1;
      pivotW.x += Math.sin(ph) * 0.18; // blad tilt bij de terugslag
      const dir = new THREE.Vector3().subVectors(pivotW, handW).normalize();
      c.oar.position.copy(handW);
      c.oar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
      c.oar.scale.set(1, 1, 3.4);
      c.blade.scale.set(1, 1, 1 / 3.4);
      c.blade.position.set(0, 0, 0.92);
    });
  }

  let lastBreak = -1;
  function render(dt) {
    state.time += dt;
    const t = state.time;
    seaMat.uniforms.uTime.value = t;
    starMat.uniforms.uTime.value = t;
    postMat.uniforms.uTime.value = reduced ? 0 : t;

    // de golf rijst tijdens de daling en breekt verder bij het scrollen
    const br = Math.min(1, 0.35 + 0.35 * easeIO(state.intro) + 0.3 * state.scroll);
    if (!reduced || Math.abs(br - lastBreak) > 1e-4) {
      crest.update(br, reduced ? 0 : t);
      face.update(br, reduced ? 0 : t);
      lastBreak = br;
    }

    boat.position.y = 0.15 + (reduced ? 0 : Math.sin(t * 1.2) * 0.12);
    boat.rotation.z = reduced ? 0 : Math.sin(t * 0.9) * 0.025;
    boat.rotation.x = reduced ? 0 : Math.sin(t * 1.1 + 1) * 0.02;
    animateCrew(t);

    sun.lookAt(camera.position);
    placeCamera();

    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  }

  resize();

  return {
    state,
    render,
    resize,
    setFade(v) { postMat.uniforms.uFade.value = v; },
    dispose() { renderer.dispose(); rt.dispose(); },
  };
}
