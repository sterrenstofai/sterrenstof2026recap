// De golf: een echte 3D-scène in three.js.
// Golf, zee, boot, vijf astronauten, berg en zon zijn geometrie met
// eigen shaders (vlakke houtsnedekleuren). Een nabewerking tekent
// inktlijnen langs dieptesprongen en legt papierkorrel over het beeld.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import ringPatroon from './img/ring-patroon.jpg';
import jtbKaart0 from './img/jtb-kaart-0.jpg';
import jtbKaart1 from './img/jtb-kaart-1.jpg';
import jtbKaart2 from './img/jtb-kaart-2.jpg';
import sneeuwStorm from './img/sneeuw-storm.jpg';
import sneeuwDuinen from './img/sneeuw-duinen.jpg';
import sloLucht from './img/slo-lucht.jpg';
import sloVloer from './img/slo-vloer.jpg';
import exLucht from './img/ex-lucht.jpg';
import exVloer from './img/ex-vloer.jpg';
import jtbLucht from './img/jtb-lucht.jpg';
import jtbVloer from './img/jtb-vloer.jpg';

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

// Onthulling met ruis, zoals de referentie het doet: een fragment is pas
// zichtbaar als de ruiswaarde op die plek onder de voortgang ligt.
// Twee voortgangen: de effen blauwe kopie loopt voor, de echte scène volgt.
export const REVEAL = {
  echt: { value: 2 },   // -1 = niets, 1.2 = alles
  kopie: { value: 2 },
  zuilEcht: { value: -1 },  // de lichtzuilen van SLO hebben een eigen onthulling
  zuilKopie: { value: -1 },
  abriEcht: { value: -1 },  // en de abri van Sheltersuit ook
  abriKopie: { value: -1 },
  skeletEcht: { value: -1 }, // en het houten skelet van Explorius
  skeletKopie: { value: -1 },
  kaartEcht: { value: -1 },  // en de woningkaarten van Jähnig + Ter Braak
  kaartKopie: { value: -1 },
};
const revealChunk = /* glsl */ `
  uniform float uReveal;
  float rHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float rNoise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(rHash(i + vec3(0,0,0)), rHash(i + vec3(1,0,0)), f.x), mix(rHash(i + vec3(0,1,0)), rHash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(rHash(i + vec3(0,0,1)), rHash(i + vec3(1,0,1)), f.x), mix(rHash(i + vec3(0,1,1)), rHash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  // vlekkerig veld tussen -1 en 1
  float rField(vec3 p) { return (rNoise(p) * 0.65 + rNoise(p * 2.13 + 7.1) * 0.35) * 2.0 - 1.0; }
  bool revealHidden(vec3 p) { return uReveal < 1.15 && rField(p * 0.07) > uReveal; }
  // Objecten kennen drie toestanden op dezelfde plek: onzichtbaar, effen blauw, echt.
  // Zo beweegt het blauwe stadium altijd precies mee met het object.
  uniform float uRevealKopie;
  uniform vec3 KOPIE_KLEUR; // effen kleur van het tussenstadium (blauw, of crème op een blauwe scène)
  #define REVEAL_STAGE(P) { float rf_ = rField((P) * 0.07); \
    if (uRevealKopie < 1.15 && rf_ > uRevealKopie) discard; \
    if (uReveal < 1.15 && rf_ > uReveal) { gl_FragColor = vec4(KOPIE_KLEUR, 1.0); return; } }
`;
const revealUniform = (which, kopie = 'kopie', kleur = 0x14285a) => ({ uReveal: REVEAL[which], uRevealKopie: REVEAL[kopie], KOPIE_KLEUR: { value: hex(kleur) } });

function toonMaterial({ lit, shade, stripe = 0, stripeColor = PAL.inkt, side = THREE.FrontSide, fog = true, reveal = 'echt', revealKopie = 'kopie', kopieKleur = 0x14285a }) {
  return new THREE.ShaderMaterial({
    side,
    uniforms: {
      ...revealUniform(reveal, revealKopie, kopieKleur),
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
      ${revealChunk}
      void main() {
        REVEAL_STAGE(vW)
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
function outlineMaterial(width = 0.0021, reveal = 'echt') {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uWidth: { value: width }, uInk: { value: hex(PAL.inkt) }, ...revealUniform(reveal) },
    vertexShader: /* glsl */ `
      uniform float uWidth;
      varying vec3 vW;
      void main() {
        vW = (modelMatrix * vec4(position, 1.0)).xyz;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        mv.xyz += n * uWidth * -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uInk;
      varying vec3 vW;
      ${revealChunk}
      void main() { REVEAL_STAGE(vW) gl_FragColor = vec4(uInk, 1.0); }`,
  });
}

// Vlak materiaal voor het Blender-model: kleur of patroon, geen licht.
function flatMaterial({ map = null, color = 0xffffff, side = THREE.FrontSide, reveal = 'echt', revealKopie = 'kopie', kopieKleur = 0x14285a, offset = false, fog = true }) {
  return new THREE.ShaderMaterial({
    side,
    polygonOffset: offset,
    polygonOffsetFactor: offset ? 2 : 0,
    polygonOffsetUnits: offset ? 4 : 0,
    uniforms: {
      uMap: { value: map },
      uUseMap: { value: map ? 1 : 0 },
      uColor: { value: hex(color) },
      uUseFog: { value: fog ? 1 : 0 },
      ...revealUniform(reveal, revealKopie, kopieKleur),
      ...fogUniforms(),
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform float uUseMap, uUseFog; uniform vec3 uColor;
      varying vec2 vUv; varying vec3 vW;
      ${fogChunk}
      ${revealChunk}
      void main() {
        REVEAL_STAGE(vW)
        vec3 col = uUseMap > 0.5 ? texture2D(uMap, vUv).rgb : uColor;
        if (uUseFog > 0.5) col = applyFog(col, distance(vW, cameraPosition));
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
      ...revealUniform('kopie'),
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
      ${revealChunk}
      void main() {
        if (revealHidden(vW)) discard;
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
    uniforms: { uTop: { value: hex(PAL.luchtTop) }, uMid: { value: hex(PAL.lucht) }, uHor: { value: hex(PAL.horizon) }, ...revealUniform('kopie') },
    vertexShader: /* glsl */ `
      varying vec3 vD;
      void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop, uMid, uHor; varying vec3 vD;
      ${revealChunk}
      void main() {
        if (revealHidden(vD * 40.0)) discard;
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
    uniforms: { uTime: { value: 0 }, uDpr: { value: dpr }, uScale: { value: 1 }, uOpacity: { value: 1 } },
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
      uniform float uOpacity;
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
        gl_FragColor = vec4(vC, a * uOpacity);
      }`,
  });
}

// Mist in houtsnedestijl: zachte horizontale banen die traag drijven.
function mistMaterial({ kleur = 0xc9d6e8, dekking = 0.4, snelheid = 0.02, zaad = 0 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uDekking: { value: dekking },
      uZicht: { value: 1 },
      uKleur: { value: hex(kleur) },
      uSnelheid: { value: snelheid },
      uZaad: { value: zaad },
    },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uDekking, uZicht, uSnelheid, uZaad; uniform vec3 uKleur;
      varying vec2 vUv;
      float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y); }
      float fbm(vec2 p){ return n(p) * 0.55 + n(p * 2.1 + 3.7) * 0.3 + n(p * 4.3 + 9.1) * 0.15; }
      void main(){
        vec2 p = vec2(vUv.x * 4.0 + uTime * uSnelheid + uZaad, vUv.y * 1.3 + uZaad * 0.37);
        float wolk = fbm(p);
        // banen met een zachte onderkant en een rafelige bovenrand
        float baan = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.35 + wolk * 0.45, 0.95, vUv.y));
        float vorm = smoothstep(0.46, 0.76, wolk) * baan;
        // naar de zijkanten uitlopen
        vorm *= smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
        // twee drukgangen, zoals bij een houtsnede: een lichte waas en een dichtere kern
        float a = vorm * 0.6 + smoothstep(0.55, 0.62, vorm) * 0.4;
        gl_FragColor = vec4(uKleur, a * uDekking * uZicht);
      }`,
  });
}

function sunMaterial() {
  return new THREE.ShaderMaterial({
    depthWrite: false,
    uniforms: { uC: { value: hex(PAL.rood) }, ...revealUniform('echt') },
    vertexShader: /* glsl */ `varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position,1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 uC; varying vec3 vW; ${revealChunk} void main(){ REVEAL_STAGE(vW * 0.25) gl_FragColor = vec4(uC, 1.0); }`,
  });
}

function snowMaterial({ reveal = 'echt', revealKopie = 'kopie', kopieKleur = 0x14285a, body = PAL.berg, shade = PAL.bergSchaduw, snow = PAL.creme, fog = true } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBody: { value: hex(body) },
      uShade: { value: hex(shade) },
      uSnow: { value: hex(snow) },
      uTopY: { value: 1 },
      uUseFog: { value: fog ? 1 : 0 },
      ...revealUniform(reveal, revealKopie, kopieKleur),
      uLight: { value: new THREE.Vector3(0.6, 0.6, 0.5).normalize() },
      ...fogUniforms(),
    },
    vertexShader: /* glsl */ `
      varying vec3 vL; varying vec3 vW; varying vec3 vN;
      void main(){ vL = position; vec4 w = modelMatrix*vec4(position,1.0); vW=w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uBody, uShade, uSnow, uLight; uniform float uTopY, uUseFog;
      varying vec3 vL; varying vec3 vW; varying vec3 vN;
      ${fogChunk}
      ${revealChunk}
      void main(){
        REVEAL_STAGE(vW * 0.25)
        float ang = atan(vL.z, vL.x);
        float edge = uTopY * (0.62 + 0.08 * sin(ang * 9.0) + 0.05 * sin(ang * 23.0 + 1.3));
        vec3 col = mix(uShade, uBody, step(0.0, dot(normalize(vN), uLight)));
        float snow = step(edge, vL.y);
        // sneeuwgeulen
        float gull = step(0.86, fract(ang * 4.0)) * step(edge - uTopY * 0.18, vL.y);
        col = mix(col, uSnow, max(snow, gull * 0.9));
        if (uUseFog > 0.5) col = applyFog(col, distance(vW, cameraPosition) * 0.55);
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
  renderer.setClearColor(new THREE.Color().setHex(0xf3ead6, THREE.LinearSRGBColorSpace)); // papier
  const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.75 : 2);
  renderer.setPixelRatio(dpr);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.5, 900);

  // render target met diepte: inktlijnen langs dieptesprongen en papierkorrel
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
      uLine: { value: 1.1 * dpr },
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

  // Alles zit in één wereld die bij de onthulling indraait en groeit.
  // De buitenste groep volgt de muis.
  const muis = new THREE.Group();
  const wereld = new THREE.Group();
  muis.add(wereld);
  scene.add(muis);

  // lucht
  wereld.add(new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), skyMaterial()));

  // sterren
  const starCount = small ? 700 : 1300;
  const sp = new Float32Array(starCount * 3), ss = new Float32Array(starCount), sd = new Float32Array(starCount), sc = new Float32Array(starCount * 3);
  const gold = hex(PAL.goud), creme = hex(PAL.creme);
  let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < starCount; i++) {
    sp[i * 3] = -200 + rnd() * 400;
    sp[i * 3 + 1] = 14 + Math.pow(rnd(), 0.8) * 130;
    sp[i * 3 + 2] = -320 + rnd() * 300;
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
  wereld.add(stars);

  // zee
  const seaMat = seaMaterial();
  const seg = small ? 160 : 240;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000, seg, seg), seaMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, -0.35, -300);
  wereld.add(sea);

  // berg en zon, klein en stil in de verte
  const mountain = new THREE.Group();
  const mGeo = new THREE.ConeGeometry(30, 16, 64, 1, true);
  mGeo.translate(0, 8, 0);
  const mMat = snowMaterial();
  mMat.uniforms.uTopY.value = 16;
  inked(mountain, mGeo, mMat, null);
  mountain.position.set(-56, -1, -196);
  mountain.scale.set(0.62, 0.62, 0.4);
  wereld.add(mountain);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(6.2, 64), sunMaterial());
  sun.position.set(-64, 15, -280);
  wereld.add(sun);

  // mist: achter de boot aan de voet van de golf, voor de boot, en bij de horizon
  const mist = [];
  function mistLaag({ x, y, z, w, hoogte, ...opties }) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hoogte), mistMaterial(opties));
    m.position.set(x, y, z);
    m.renderOrder = 5;
    wereld.add(m);
    mist.push(m);
  }
  mistLaag({ x: -40, y: 9, z: -170, w: 420, hoogte: 26, kleur: 0x9fb6d8, dekking: 0.32, snelheid: 0.008, zaad: 1 });
  mistLaag({ x: 6, y: 1.6, z: 2, w: 120, hoogte: 6, kleur: 0xd7dfea, dekking: 0.34, snelheid: 0.02, zaad: 4 });
  mistLaag({ x: 22, y: 0.35, z: 15, w: 70, hoogte: 3.0, kleur: 0xe6e4da, dekking: 0.5, snelheid: 0.03, zaad: 7 });
  mistLaag({ x: 12, y: 0.6, z: 24, w: 90, hoogte: 3.4, kleur: 0xdfe3ea, dekking: 0.4, snelheid: 0.045, zaad: 11 });

  // boot met bemanning
  const outline = outlineMaterial();
  const mats = {
    suit: toonMaterial({ lit: PAL.creme, shade: PAL.schaduw, side: THREE.DoubleSide }),
    visor: toonMaterial({ lit: 0x0b1222, shade: 0x05080f }),
    patch: toonMaterial({ lit: PAL.rood, shade: 0xb83b36 }),
    wood: toonMaterial({ lit: PAL.hout, shade: 0x70401f, stripe: 7, side: THREE.DoubleSide }),
    rim: toonMaterial({ lit: 0x9b5a32, shade: PAL.houtDonker }),
    oar: toonMaterial({ lit: 0xa8683b, shade: PAL.houtDonker }),
    outline,
  };
  const oarGeo = new THREE.CylinderGeometry(0.035, 0.035, 1, 6);
  oarGeo.translate(0, 0.5, 0);
  oarGeo.rotateX(Math.PI / 2);
  const bladeGeo = new THREE.BoxGeometry(0.06, 0.26, 0.7);
  function bouwBoot(afwisselend = false) {
    const boot = new THREE.Group();
    boot.add(makeBoat(mats));
    const bemanning = [];
    for (let k = 0; k < 5; k++) { // precies vijf
      const a = makeAstronaut(mats);
      a.root.position.set(-2.75 + k * 1.3, 0.38, 0);
      a.root.scale.setScalar(1.05);
      boot.add(a.root);
      const oar = new THREE.Group();
      inked(oar, oarGeo, mats.oar, outline);
      const blade = inked(oar, bladeGeo, mats.oar, null, { pos: [0, 0, 1] });
      boot.add(oar);
      // om en om links en rechts als dat gevraagd is (van achteren gezien oogt het dan recht)
      const kant = afwisselend && k % 2 === 1 ? -1 : 1;
      bemanning.push({ ...a, oar, blade, pivot: new THREE.Vector3(-2.75 + k * 1.3 - 0.25, 0.8, 0.95 * kant) });
    }
    return { boot, bemanning };
  }
  const { boot: boat, bemanning: crew } = bouwBoot();
  boat.rotation.y = 0.12;
  boat.scale.setScalar(1.3);
  wereld.add(boat);

  // golf uit Blender
  const draco = new DRACOLoader();
  draco.setDecoderPath('/draco/');
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  const ready = new Promise((resolve) => {
    loader.load('/models/golf.glb', (gltf) => {
      const golf = gltf.scene;
      golf.traverse((o) => {
        if (!o.isMesh) return;
        const conv = (m) => (m.name === 'Inkt'
          ? flatMaterial({ color: PAL.inkt })
          : flatMaterial({ map: m.map || null, color: m.map ? 0xffffff : (m.name === 'Schuim' ? PAL.creme : 0x1d3c78) }));
        o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
        if (o.material.map) o.material.map.colorSpace = THREE.NoColorSpace;
      });
      // patronen in de kleurruimte waarin ze zijn getekend
      golf.traverse((o) => {
        if (!o.isMesh) return;
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
          const t = m.uniforms.uMap.value;
          if (t) { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; }
        });
      });
      wereld.add(golf);
      resolve();
    }, undefined, (err) => { console.warn('golf niet geladen', err); resolve(); });
  });

  /* ---------------- tunnel: in de golf ---------------- */
  // Een buis met het golfpatroon, spiraalsgewijs, schuimringen en licht aan
  // het eind. De bemanning roeit voor je uit; sterren tuimelen voorbij.
  const tunnel = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(60, 1, 0.3, 700), vaart: 0, uit: 0, snelheid: 1, intro: false };
  const R = 9, LENGTE = 520;
  const patroon = new THREE.TextureLoader().load(ringPatroon, (t) => { t.needsUpdate = true; });
  patroon.wrapS = patroon.wrapT = THREE.RepeatWrapping;
  patroon.colorSpace = THREE.NoColorSpace;
  patroon.anisotropy = 4;
  patroon.minFilter = THREE.LinearFilter; // geen mipmaps: anders een lijn op de naad van de buis
  patroon.generateMipmaps = false;
  const buisMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uMap: { value: patroon },
      uVaart: { value: 0 },
      uTijd: { value: 0 },
      uLicht: { value: hex(0xf3ead6) },
      uSchuim: { value: hex(PAL.creme) },
      uInkt: { value: hex(PAL.inkt) },
      uDiep: { value: hex(0x14285a) },
      uUit: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vW;
      void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform float uVaart, uTijd, uUit;
      uniform vec3 uLicht, uSchuim, uInkt, uDiep;
      varying vec2 vUv; varying vec3 vW;
      const float TAU = 6.2831853;
      void main(){
        float d = -vW.z;                 // afstand de buis in
        float s = d + uVaart;            // positie langs de buis, schuift met de vaart
        float hoek = vUv.x;
        // spiraal: het patroon draait mee met de diepte
        vec2 t = vec2(hoek * 5.0 + s * 0.012, s * 0.055);
        vec3 col = texture2D(uMap, t).rgb;
        col = mix(uDiep, col, 0.85);
        // schuimringen met een gekrulde rand
        float rand = 0.10 * sin(hoek * TAU * 9.0 + s * 0.25) + 0.05 * sin(hoek * TAU * 23.0 - s * 0.4);
        float f = fract(s / 22.0 + rand + hoek); // hele omwenteling: geen naad
        float schuim = smoothstep(0.0, 0.01, f) * (1.0 - smoothstep(0.14, 0.15, f));
        float lijn = (1.0 - smoothstep(0.0, 0.012, abs(f - 0.15))) + (1.0 - smoothstep(0.0, 0.012, f));
        col = mix(col, uSchuim, schuim * 0.92);
        col = mix(col, uInkt, clamp(lijn, 0.0, 1.0) * 0.85 * (1.0 - smoothstep(60.0, 160.0, d)));
        // licht aan het eind van de buis
        float licht = smoothstep(mix(40.0, 0.0, uUit), mix(260.0, 30.0, uUit), d);
        col = mix(col, uLicht, licht);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const buisGeo = new THREE.CylinderGeometry(R, R, LENGTE, 96, 1, true);
  buisGeo.rotateX(Math.PI / 2);
  buisGeo.translate(0, 0, -LENGTE / 2 + 6);
  tunnel.scene.add(new THREE.Mesh(buisGeo, buisMat));

  // de bemanning in de golf
  const { boot: tBoot, bemanning: tCrew } = bouwBoot(true);
  tBoot.rotation.y = Math.PI / 2; // recht de buis in: je zit achter de bemanning
  tBoot.scale.setScalar(1.25);
  tunnel.scene.add(tBoot);

  // vierpuntige sterren, de vorm van het merkteken
  const sterVorm = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 === 0 ? 1 : 0.22;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) sterVorm.moveTo(x, y); else sterVorm.lineTo(x, y);
  }
  sterVorm.closePath();
  const sterGeo = new THREE.ExtrudeGeometry(sterVorm, { depth: 0.22, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 1 });
  sterGeo.center();
  sterGeo.computeVertexNormals();
  const sterMat = toonMaterial({ lit: PAL.goud, shade: 0xa9873d, fog: false });
  const sterRand = outlineMaterial(0.003);
  const tSterren = [];
  let zaad = 9;
  const toeval = () => ((zaad = (zaad * 16807) % 2147483647) / 2147483647);
  function plaatsSter(st, ver) {
    const hoek = toeval() * Math.PI * 2, r = 2 + toeval() * (R - 4);
    st.position.set(Math.cos(hoek) * r, Math.sin(hoek) * r * 0.8 + 1, ver ? -40 - toeval() * 140 : -5 - toeval() * 170);
    st.userData.spin = new THREE.Vector3(toeval() - 0.5, toeval() - 0.5, toeval() - 0.5).multiplyScalar(2.4);
    st.scale.setScalar(0.35 + toeval() * 0.6);
  }
  for (let i = 0; i < (small ? 22 : 34); i++) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(sterGeo, sterMat));
    g.add(new THREE.Mesh(sterGeo, sterRand));
    plaatsSter(g, false);
    tunnel.scene.add(g);
    tSterren.push(g);
  }

  function renderTunnel(dt) {
    const t = state.time;
    const cam = tunnel.camera;
    const staand = state.aspect < 0.9;
    cam.fov = staand ? 74 : 58;
    cam.aspect = state.aspect;
    if (tunnel.intro) {
      // startscherm: geen boot, jij hangt midden in de draaikolk. De muis stuurt,
      // de golf draait langzaam om je heen.
      tBoot.visible = false;
      tunnel.sx = (tunnel.sx || 0) + (state.mx - (tunnel.sx || 0)) * Math.min(1, dt * 2.5);
      tunnel.sy = (tunnel.sy || 0) + (state.my - (tunnel.sy || 0)) * Math.min(1, dt * 2.5);
      cam.position.set(tunnel.sx * 1.6, -tunnel.sy * 1.2, 4);
      cam.lookAt(-tunnel.sx * 5, tunnel.sy * 3.5, -60);
      cam.rotateZ(reduced ? 0 : t * 0.07);
    } else {
      // achter de boot, iets hoger: je kijkt over de schouders van de bemanning de golf in
      tBoot.visible = true;
      cam.position.set(1.3, -R + 6.2, 3);
      cam.lookAt(0, -R + 2.4, -60);
    }
    cam.updateProjectionMatrix();
    // de vaart loopt op tijd, en sneller als er harder gescrold wordt
    const v = reduced ? 0 : (9 + 60 * tunnel.uit) * tunnel.snelheid;
    tunnel.vaart += v * dt;
    buisMat.uniforms.uVaart.value = tunnel.vaart;
    buisMat.uniforms.uTijd.value = t;
    buisMat.uniforms.uUit.value = tunnel.uit;
    // boot voor je uit, deint licht
    tBoot.position.set(Math.sin(t * 0.4) * 0.25, -R + 1.5 + Math.sin(t * 1.1) * 0.12, -10 - tunnel.uit * 34);
    tBoot.rotation.x = Math.sin(t * 0.9) * 0.03; // rollen om de lengteas
    animateCrew(t, tBoot, tCrew, 2.6);
    for (const st of tSterren) {
      st.position.z += v * dt * 1.15;
      st.rotation.x += st.userData.spin.x * dt;
      st.rotation.y += st.userData.spin.y * dt;
      st.rotation.z += st.userData.spin.z * dt;
      if (st.position.z > cam.position.z - 7) plaatsSter(st, true);
    }
    postMat.uniforms.uNear.value = cam.near;
    postMat.uniforms.uFar.value = cam.far;
    renderer.setRenderTarget(rt);
    renderer.render(tunnel.scene, cam);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  }

  /* ---------------- landschap: elk moment is een gezicht op de berg ---------------- */
  // Zoals Hokusai's gezichten op de Fuji: de berg klein in de verte, heuvels,
  // water, dennen, wolkenbanden en vogels. Gedeeld door de 3D-momenten.
  function maakLandschap(scene, { nacht = false, reveal, revealKopie, kopieKleur = 0x14285a, berg = [0, -300, 1.4], zon = [40, 40, -340], dennen = [], water = true, vogels = true }) {
    const r = { reveal, revealKopie, kopieKleur, fog: false };
    const groep = new THREE.Group();
    scene.add(groep);
    // veld
    const veld = new THREE.Mesh(new THREE.CircleGeometry(420, 64), toonMaterial({ lit: nacht ? 0xe9e6dc : 0xe6d8b8, shade: nacht ? 0xc3cede : 0xd7c7a4, ...r }));
    veld.rotation.x = -Math.PI / 2; veld.position.set(0, -0.08, -60);
    groep.add(veld);
    // water met golflijnen
    if (water) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(900, 90), toonMaterial({ lit: nacht ? 0x16305f : 0x2f5a99, shade: nacht ? 0x101f45 : 0x244d8a, stripe: 0.55, stripeColor: nacht ? 0x2f5a99 : 0x7da2d4, ...r }));
      w.rotation.x = -Math.PI / 2; w.position.set(0, 0.02, -175);
      groep.add(w);
    }
    // heuvels in lagen, verder weg lichter
    const heuvels = [[-120, -150, 46, 9, 18], [-40, -140, 38, 7, 14], [70, -145, 52, 10, 16], [150, -160, 40, 8, 14], [-200, -165, 44, 8, 16]];
    heuvels.forEach(([x, z, sx, sy, sz], i) => {
      const geo = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2);
      const mat = nacht
        ? snowMaterial({ reveal, revealKopie, kopieKleur, body: 0x1d3c78, shade: 0x14285a, snow: 0xeae6da, fog: false })
        : toonMaterial({ lit: i % 2 ? 0x7d9fcc : 0x5f86bd, shade: i % 2 ? 0x5f86bd : 0x4a70aa, ...r });
      if (nacht) mat.uniforms.uTopY.value = 1.35;
      const m = new THREE.Mesh(geo, mat);
      m.scale.set(sx, sy, sz); m.position.set(x, -0.1, z);
      groep.add(m);
    });
    // de berg
    const bGeo = new THREE.ConeGeometry(30, 16, 64, 1, true);
    bGeo.translate(0, 8, 0);
    const bMat = snowMaterial({ reveal, revealKopie, kopieKleur, body: nacht ? 0x2f5a99 : PAL.berg, shade: nacht ? 0x1f3f7a : PAL.bergSchaduw, fog: false });
    bMat.uniforms.uTopY.value = 16;
    const bergM = new THREE.Mesh(bGeo, bMat);
    bergM.position.set(berg[0], -1, berg[1]); bergM.scale.set(berg[2], berg[2], berg[2] * 0.6);
    groep.add(bergM);
    // zon of maan
    const schijf = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.ShaderMaterial({
      uniforms: { uC: { value: hex(nacht ? 0xf1e6cb : PAL.rood) }, ...revealUniform(reveal, revealKopie, kopieKleur) },
      vertexShader: /* glsl */ `varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position,1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `uniform vec3 uC; varying vec3 vW; ${revealChunk} void main(){ REVEAL_STAGE(vW * 0.25) gl_FragColor = vec4(uC, 1.0); }`,
    }));
    schijf.position.set(...zon);
    groep.add(schijf);
    // Japanse dennen: gebogen stam met platte kussens naald
    const stamMat = toonMaterial({ lit: 0x6b3d22, shade: 0x45261a, ...r });
    const naaldMat = toonMaterial({ lit: nacht ? 0x2a4f7d : 0x2a5b6e, shade: nacht ? 0x162c52 : 0x1a3d4f, ...r });
    const sneeuwKap = nacht ? toonMaterial({ lit: 0xf1ecdf, shade: 0xc3cede, ...r }) : null;
    let zd = 17;
    const tv = () => ((zd = (zd * 16807) % 2147483647) / 2147483647);
    dennen.forEach(([x, z, h, buig]) => {
      const pts = [];
      for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(new THREE.Vector3(x + Math.sin(t * 2.4) * buig * h * 0.25, t * h, z + Math.sin(t * 1.7) * h * 0.05)); }
      const curve = new THREE.CatmullRomCurve3(pts);
      groep.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, h * 0.035, 6), stamMat));
      for (let k = 0; k < 4; k++) {
        const t = 0.55 + k * 0.15;
        const c = curve.getPoint(Math.min(1, t));
        const pw = h * (0.34 - k * 0.05) * (0.85 + tv() * 0.3);
        const kus = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), naaldMat);
        kus.scale.set(pw, h * 0.07, pw * 0.7);
        kus.position.set(c.x + (tv() - 0.5) * h * 0.2 + (k % 2 ? -1 : 1) * pw * 0.35, c.y, c.z);
        groep.add(kus);
        if (sneeuwKap) {
          const kap = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), sneeuwKap);
          kap.scale.set(pw * 0.92, h * 0.06, pw * 0.62); kap.position.set(kus.position.x, c.y + h * 0.02, c.z);
          groep.add(kap);
        }
      }
    });
    // wolkenbanden in houtsnedestijl
    const banden = [];
    const bandKleur = nacht ? 0x8fa8cf : 0xd9bf94;
    [[-60, 30, -220, 260, 14, 0.75], [80, 52, -260, 220, 12, 0.6], [-20, 12, -120, 300, 8, 0.55]].forEach(([x, y, z, w, h, d], i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mistMaterial({ kleur: bandKleur, dekking: d, snelheid: 0.01 + i * 0.006, zaad: 3 + i * 5 }));
      m.position.set(x, y, z); m.renderOrder = 5;
      groep.add(m); banden.push(m);
    });
    // vogels: kleine V's in inkt
    const vogelGroep = new THREE.Group();
    if (vogels) {
      const pts = [];
      for (let i = 0; i < 9; i++) {
        const bx = -10 + i * 4 + tv() * 3, by = 46 + tv() * 10, s2 = 0.9 + tv() * 0.8;
        pts.push(new THREE.Vector3(bx - s2, by + s2 * 0.5, 0), new THREE.Vector3(bx, by, 0), new THREE.Vector3(bx, by, 0), new THREE.Vector3(bx + s2, by + s2 * 0.5, 0));
      }
      const vl = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: new THREE.Color().setHex(nacht ? 0xf1e6cb : PAL.inkt, THREE.LinearSRGBColorSpace), transparent: true, opacity: 0 }));
      vogelGroep.add(vl); vogelGroep.position.set(20, 0, -200);
      groep.add(vogelGroep);
    }
    return {
      update(t, cam, zicht) {
        for (const m of banden) {
          m.material.uniforms.uTime.value = reduced ? 0 : t;
          m.material.uniforms.uZicht.value = zicht;
          m.quaternion.copy(cam.quaternion);
        }
        schijf.lookAt(cam.position);
        if (vogels) {
          vogelGroep.children[0].material.opacity = 0.75 * zicht;
          vogelGroep.position.x = 20 + (reduced ? 0 : (t * 1.6) % 120) - 60;
          vogelGroep.position.y = reduced ? 0 : Math.sin(t * 0.8) * 1.2;
        }
      },
    };
  }

  /* ---------------- gevulde plaat: koepel met patroon en een vloer ---------------- */
  // Zoals de tunnel: het beeld is van rand tot rand gevuld. Een koepel met een
  // getekend patroon die langzaam draait, en een vloer met een tweede patroon.
  const laadPatroon = (src) => { const t = new THREE.TextureLoader().load(src); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  function vulPlaat(scene, { lucht, vloer, reveal, revealKopie, kopieKleur = 0x14285a, herhaal = [6, 3], vloerMaat = 26, draai = 0.012 }) {
    const r = { reveal, revealKopie, kopieKleur, fog: false };
    const kg = new THREE.SphereGeometry(260, 64, 32);
    { const uv = kg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * herhaal[0], uv.getY(i) * herhaal[1]); }
    const koepelM = new THREE.Mesh(kg, flatMaterial({ map: laadPatroon(lucht), side: THREE.BackSide, ...r }));
    scene.add(koepelM);
    const vg = new THREE.CircleGeometry(250, 96);
    { const pos = vg.attributes.position, uv = vg.attributes.uv; for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / vloerMaat, pos.getY(i) / vloerMaat); }
    const vloerM = new THREE.Mesh(vg, flatMaterial({ map: laadPatroon(vloer), ...r }));
    vloerM.rotation.x = -Math.PI / 2; vloerM.position.y = -0.62;
    scene.add(vloerM);
    return { update(t) { koepelM.rotation.y = reduced ? 0 : t * draai; } };
  }

  /* ---------------- 04 · lichtzuilen (SLO) ---------------- */
  // Drie lichtzuilen op crème papier, in de geest van prent 06. De contour
  // komt uit de nabewerking (dieptesprongen). Eigen
  // onthulling (effen blauw, ruis, indraaien); daarna gaan de schermen aan.
  const zuilen = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(30, 1, 1, 600), draai: Math.PI * 0.5, schaal: 0.7, scroll: 0, aan: 0, mx: 0, my: 0 };
  const zMuis = new THREE.Group(), zGroep = new THREE.Group();
  zMuis.add(zGroep);
  zuilen.scene.add(zMuis);
  // De zuilen staan in een zaal van ringen en licht, op een vloer van rimpelingen.
  const zLand = vulPlaat(zuilen.scene, { lucht: sloLucht, vloer: sloVloer, reveal: 'zuilEcht', revealKopie: 'zuilKopie' });
  // scherminhoud: crème licht met blauwe ringen en goudstof (getekend op canvas)
  const schermCanvas = document.createElement('canvas');
  schermCanvas.width = 512; schermCanvas.height = 1024;
  {
    const c = schermCanvas.getContext('2d');
    const g = c.createLinearGradient(0, 0, 512, 0);
    g.addColorStop(0, '#efe3c4'); g.addColorStop(0.5, '#fbf3df'); g.addColorStop(1, '#efe3c4');
    c.fillStyle = g; c.fillRect(0, 0, 512, 1024);
    let z = 5; const r = () => ((z = (z * 16807) % 2147483647) / 2147483647);
    // banen van dunne lijnen
    c.strokeStyle = 'rgba(47, 90, 153, .35)'; c.lineWidth = 2;
    for (let y = 0; y < 1024; y += 64) for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(0, y + k * 6); c.lineTo(512, y + k * 6); c.stroke(); }
    // grote vette ringen en half gevulde cirkels, in een rustig raster
    for (let i = 0; i < 9; i++) {
      const x = i % 2 ? 330 : 180, y = 60 + i * 114, rad = 58 + r() * 30;
      c.lineWidth = 14; c.strokeStyle = '#1f3f7a';
      c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.stroke();
      c.fillStyle = r() < 0.5 ? '#2f5a99' : '#1f3f7a';
      c.beginPath(); c.arc(x, y, rad * 0.55, Math.PI * (0.5 + r()), Math.PI * (1.5 + r())); c.fill();
      c.lineWidth = 3; c.strokeStyle = '#5f8bc6';
      c.beginPath(); c.arc(x, y, rad + 16, 0, Math.PI * 2); c.stroke();
    }
    c.fillStyle = '#d8b25a';
    for (let i = 0; i < 200; i++) { c.beginPath(); c.arc(r() * 512, r() * 1024, 1.5 + r() * 3, 0, Math.PI * 2); c.fill(); }
  }
  const schermTex = new THREE.CanvasTexture(schermCanvas);
  schermTex.colorSpace = THREE.NoColorSpace;
  schermTex.wrapS = schermTex.wrapT = THREE.RepeatWrapping;
  const schermMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: schermTex }, uAan: { value: 0 }, uLoop: { value: 0 },
      uUit: { value: hex(0x1d3c78) }, ...revealUniform('zuilEcht', 'zuilKopie'),
    },
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform float uAan, uLoop; uniform vec3 uUit;
      varying vec2 vUv; varying vec3 vW;
      ${revealChunk}
      void main(){
        REVEAL_STAGE(vW)
        vec3 aan = texture2D(uMap, vec2(vUv.x, vUv.y * 2.0 - uLoop)).rgb;
        // de randen van het scherm gloeien iets minder
        float rand = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        aan *= mix(0.86, 1.0, rand);
        gl_FragColor = vec4(mix(uUit, aan, uAan), 1.0);
      }`,
  });
  const lijfMat = toonMaterial({ lit: 0x1f3f7a, shade: 0x14285a, fog: false, reveal: 'zuilEcht', revealKopie: 'zuilKopie' });
  const zuilData = [[-11, 27, -4], [0, 33, 2], [11, 24, -2]];
  zuilData.forEach(([x, h, zz], i) => {
    const zuil = new THREE.Group();
    const b = 5.2;
    const lijf = new THREE.Mesh(new THREE.BoxGeometry(b, h, b), lijfMat);
    lijf.position.y = h / 2;
    const scherm = new THREE.Mesh(new THREE.BoxGeometry(b * 1.02, h - 3.2, b * 1.02), schermMat);
    scherm.position.y = h / 2 + 0.2;
    const sok = new THREE.Mesh(new THREE.BoxGeometry(b * 1.12, 1.2, b * 1.12), lijfMat);
    sok.position.y = 0.6;
    zuil.add(lijf, scherm, sok);
    zuil.position.set(x, 0, zz);
    zuil.rotation.y = 0.35 - i * 0.18;
    zGroep.add(zuil);
  });
  // schaduw op het papier
  const schaduwMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setHex(0x101b33, THREE.LinearSRGBColorSpace), transparent: true, opacity: 0.1, depthWrite: false });
  zuilData.forEach(([x, , zz]) => {
    const s2 = new THREE.Mesh(new THREE.CircleGeometry(6, 40), schaduwMat);
    s2.rotation.x = -Math.PI / 2; s2.scale.set(1, 0.45, 1); s2.position.set(x + 1.5, 0.02, zz + 1);
    zGroep.add(s2);
  });
  // warm licht op het papier onder elke zuil, gaat mee aan met de schermen
  const lichtMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uAan: { value: 0 }, uKleur: { value: hex(0xf2d58c) } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `uniform float uAan; uniform vec3 uKleur; varying vec2 vUv;
      void main(){ float d = length(vUv - 0.5) * 2.0; float a = (1.0 - smoothstep(0.2, 1.0, d)) * 0.55 * uAan;
        // twee drukgangen: zachte gloed en een vlakke kern
        a += (1.0 - step(0.42, d)) * 0.18 * uAan; gl_FragColor = vec4(uKleur, a); }`,
  });
  zuilData.forEach(([x, , zz]) => {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), lichtMat);
    l.rotation.x = -Math.PI / 2; l.scale.set(1, 0.6, 1); l.position.set(x, 0.05, zz + 2);
    l.renderOrder = 2;
    zGroep.add(l);
  });

  // goudstof in de lucht
  const zsN = 220, zsp = new Float32Array(zsN * 3), zss = new Float32Array(zsN), zsd = new Float32Array(zsN), zsc = new Float32Array(zsN * 3);
  for (let i = 0; i < zsN; i++) {
    zsp[i * 3] = -60 + rnd() * 120; zsp[i * 3 + 1] = rnd() * 60; zsp[i * 3 + 2] = -50 + rnd() * 60;
    zss[i] = 3 + rnd() * 5; zsd[i] = rnd() * 0.9;
    zsc[i * 3] = gold.x; zsc[i * 3 + 1] = gold.y; zsc[i * 3 + 2] = gold.z;
  }
  const zsGeo = new THREE.BufferGeometry();
  zsGeo.setAttribute('position', new THREE.BufferAttribute(zsp, 3));
  zsGeo.setAttribute('aSize', new THREE.BufferAttribute(zss, 1));
  zsGeo.setAttribute('aSeed', new THREE.BufferAttribute(zsd, 1));
  zsGeo.setAttribute('aColor', new THREE.BufferAttribute(zsc, 3));
  const zsMat = starMaterial(dpr);
  zsMat.uniforms.uOpacity.value = 0;
  const zStof = new THREE.Points(zsGeo, zsMat);
  zStof.frustumCulled = false;
  zGroep.add(zStof);

  function renderZuilen(dt) {
    const t = state.time;
    const cam = zuilen.camera;
    const staand = state.aspect < 0.9;
    cam.fov = staand ? 48 : 30;
    cam.aspect = state.aspect;
    if (staand) { cam.position.set(0, 26, 96); cam.lookAt(0, 22, 0); }
    else { cam.position.set(-14, 24, 92); cam.lookAt(-14, 17, 0); }
    cam.updateProjectionMatrix();
    // zuilen rechts op de laptop (tekst links), in het midden op de telefoon
    zGroep.position.set(staand ? 0 : 6, zuilen.scroll * 10, 0);
    zGroep.rotation.y = zuilen.draai - zuilen.scroll * Math.PI * 0.08;
    zGroep.scale.setScalar(zuilen.schaal);
    zMuis.rotation.y += (state.mx * 0.06 - zMuis.rotation.y) * Math.min(1, dt * 1.2);
    zMuis.rotation.x += (state.my * 0.025 - zMuis.rotation.x) * Math.min(1, dt * 1.2);
    zLand.update(t);
    schermMat.uniforms.uAan.value = zuilen.aan;
    lichtMat.uniforms.uAan.value = zuilen.aan;
    schermMat.uniforms.uLoop.value = reduced ? 0 : t * 0.02;
    zsMat.uniforms.uTime.value = t;
    zsMat.uniforms.uOpacity.value = zuilen.aan;
    postMat.uniforms.uNear.value = cam.near;
    postMat.uniforms.uFar.value = cam.far;
    renderer.setRenderTarget(rt);
    renderer.render(zuilen.scene, cam);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  }

  /* ---------------- 05 · abri (Sheltersuit) ---------------- */
  // Een abri in de sneeuw, 's nachts. In de lichtbak hangt de echte poster
  // van de campagne. Op blauw verschijnt hij via een crème tussenstadium.
  const abri = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(30, 1, 1, 900), draai: Math.PI * 0.5, schaal: 0.7, scroll: 0, aan: 0 };
  abri.scene.background = new THREE.Color().setHex(0x1f3f7a, THREE.LinearSRGBColorSpace);
  const aMuis = new THREE.Group(), aGroep = new THREE.Group();
  aMuis.add(aGroep); abri.scene.add(aMuis);
  // De abri staat middenin een sneeuwstorm, op een vloer van sneeuwgolven.
  const aLand = vulPlaat(abri.scene, { lucht: sneeuwStorm, vloer: sneeuwDuinen, reveal: 'abriEcht', revealKopie: 'abriKopie', kopieKleur: PAL.creme });
  const ar = { reveal: 'abriEcht', revealKopie: 'abriKopie', kopieKleur: PAL.creme, fog: false };
  const staal = toonMaterial({ lit: 0x2a3a5c, shade: 0x141d33, ...ar });
  const sneeuw = toonMaterial({ lit: 0xf3ecdc, shade: 0xc3cede, ...ar });
  const glas = new THREE.MeshBasicMaterial({ color: new THREE.Color().setHex(0x9fb6d8, THREE.LinearSRGBColorSpace), transparent: true, opacity: 0.18, depthWrite: false });
  const posterTex = new THREE.Texture(); // de poster van Sheltersuit is weggehaald; deze scène wordt niet meer getoond
  posterTex.colorSpace = THREE.NoColorSpace;
  const posterMat = flatMaterial({ map: posterTex, ...ar });
  const doos = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); aGroep.add(m); return m; };
  // grond met sneeuw, dak met sneeuw, palen, bank, lichtbak
  doos(22, 0.6, 10, sneeuw, 0, -0.3, 0);
  doos(16, 0.7, 6, staal, 0, 9.2, 0);
  doos(16.6, 0.5, 6.4, sneeuw, 0, 9.75, 0);
  for (const x of [-7.6, 0, 7.6]) doos(0.45, 9, 0.45, staal, x, 4.5, -2.6);
  for (const x of [-7.6, 7.6]) doos(0.45, 9, 0.45, staal, x, 4.5, 2.6);
  doos(6, 0.35, 1.2, staal, -3.6, 1.7, -1.8);
  for (const x of [-6, -1.2]) doos(0.3, 1.7, 0.3, staal, x, 0.85, -1.8);
  doos(5.6, 8.2, 0.6, staal, 3.8, 4.4, -2.5);
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 7.27), posterMat);
  poster.position.set(3.8, 4.4, -2.18);
  aGroep.add(poster);
  // glas achter en aan de zijkant
  const ruit = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glas); m.position.set(x, y, z); m.rotation.y = ry; m.renderOrder = 4; aGroep.add(m); };
  ruit(7.2, 8.2, -3.8, 4.5, -2.6, 0);
  ruit(5, 8.2, -7.6, 4.5, 0, Math.PI / 2);
  // warm licht van de lichtbak op de sneeuw
  const abriLicht = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uAan: { value: 0 }, uKleur: { value: hex(0xf2d58c) } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `uniform float uAan; uniform vec3 uKleur; varying vec2 vUv;
      void main(){ float d = length(vUv - 0.5) * 2.0; float a = (1.0 - smoothstep(0.1, 1.0, d)) * 0.5 * uAan; gl_FragColor = vec4(uKleur, a); }`,
  });
  const lichtVlak = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), abriLicht);
  lichtVlak.rotation.x = -Math.PI / 2; lichtVlak.position.set(3.8, 0.02, 1.5); lichtVlak.renderOrder = 3;
  aGroep.add(lichtVlak);
  // vallende sneeuw
  const vlokN = small ? 260 : 420;
  const vlokPos = new Float32Array(vlokN * 3), vlokV = new Float32Array(vlokN);
  for (let i = 0; i < vlokN; i++) { vlokPos[i * 3] = -50 + rnd() * 100; vlokPos[i * 3 + 1] = rnd() * 50; vlokPos[i * 3 + 2] = -30 + rnd() * 60; vlokV[i] = 1.2 + rnd() * 2; }
  const vlokGeo = new THREE.BufferGeometry();
  vlokGeo.setAttribute('position', new THREE.BufferAttribute(vlokPos, 3));
  const vlokMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uDpr: { value: dpr }, uZicht: { value: 0 }, uKleur: { value: hex(0xf3ecdc) } },
    vertexShader: /* glsl */ `uniform float uDpr; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uDpr * clamp(220.0 / -mv.z, 1.5, 7.0); }`,
    fragmentShader: /* glsl */ `uniform float uZicht; uniform vec3 uKleur; void main(){ float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(uKleur, (1.0 - smoothstep(0.3, 0.5, r)) * uZicht); }`,
  });
  const vlokken = new THREE.Points(vlokGeo, vlokMat);
  vlokken.frustumCulled = false;
  abri.scene.add(vlokken);

  function renderAbri(dt) {
    const t = state.time;
    const cam = abri.camera;
    const staand = state.aspect < 0.9;
    cam.fov = staand ? 50 : 30;
    cam.aspect = state.aspect;
    if (staand) { cam.position.set(2, 4, 44); cam.lookAt(1, 13, 0); }
    else { cam.position.set(-9, 4.5, 46); cam.lookAt(-9, 8, 0); }
    cam.updateProjectionMatrix();
    aGroep.position.set(staand ? 0 : -3, abri.scroll * 6 - (staand ? 2 : 0), 0);
    aGroep.rotation.y = abri.draai - 0.35 - abri.scroll * Math.PI * 0.06;
    aGroep.scale.setScalar(abri.schaal);
    aMuis.rotation.y += (state.mx * 0.05 - aMuis.rotation.y) * Math.min(1, dt * 1.2);
    aMuis.rotation.x += (state.my * 0.02 - aMuis.rotation.x) * Math.min(1, dt * 1.2);
    aLand.update(t, cam, abri.aan);
    abriLicht.uniforms.uAan.value = abri.aan;
    vlokMat.uniforms.uZicht.value = Math.min(1, abri.aan + 0.3);
    if (!reduced) {
      const pos = vlokGeo.attributes.position;
      for (let i = 0; i < vlokN; i++) {
        let y = pos.getY(i) - vlokV[i] * dt;
        if (y < 0) y += 50;
        pos.setY(i, y);
        pos.setX(i, pos.getX(i) + Math.sin(t * 0.7 + i) * 0.01);
      }
      pos.needsUpdate = true;
    }
    postMat.uniforms.uNear.value = cam.near;
    postMat.uniforms.uFar.value = cam.far;
    renderer.setRenderTarget(rt);
    renderer.render(abri.scene, cam);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  }

  /* ---------------- 06 · skelet (Explorius) ---------------- */
  // Een houten skelet van een huis in aanbouw op crème papier. Erin hangt een
  // gouden ster: de AI-agent die meebouwt. Balken zetten zich één voor één neer.
  const skelet = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(30, 1, 1, 600), draai: Math.PI * 0.5, schaal: 0.7, scroll: 0, bouw: 0 };
  const kMuis = new THREE.Group(), kGroep = new THREE.Group();
  kMuis.add(kGroep); skelet.scene.add(kMuis);
  // Het skelet staat in een werveling van houtnerf, op een bouwtekening.
  const kLand = vulPlaat(skelet.scene, { lucht: exLucht, vloer: exVloer, reveal: 'skeletEcht', revealKopie: 'skeletKopie' });
  const kr = { reveal: 'skeletEcht', revealKopie: 'skeletKopie', fog: false };
  const hout = toonMaterial({ lit: 0xc99a5e, shade: 0x8a5f33, stripe: 3, stripeColor: 0x6f4726, ...kr });
  const plaat = toonMaterial({ lit: 0x1f3f7a, shade: 0x14285a, ...kr });
  const balken = [];
  const balk = (a, b, dik = 0.42) => {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
    const d = new THREE.Vector3().subVectors(vb, va);
    const m = new THREE.Mesh(new THREE.BoxGeometry(dik, d.length() + dik, dik), hout);
    m.position.copy(va).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    kGroep.add(m);
    balken.push({ m, y: m.position.y });
  };
  const W2 = 7, D2 = 5, H2 = 8, NOK = 13;
  // vloerplaat
  const vloer = new THREE.Mesh(new THREE.BoxGeometry(W2 * 2 + 2, 0.8, D2 * 2 + 2), plaat);
  vloer.position.y = -0.4; kGroep.add(vloer);
  // staanders, regels, dakspanten, nok
  for (const x of [-W2, -W2 / 3, W2 / 3, W2]) for (const z of [-D2, D2]) balk([x, 0, z], [x, H2, z]);
  for (const z of [-D2, D2]) { balk([-W2, 0.2, z], [W2, 0.2, z]); balk([-W2, H2 / 2, z], [W2, H2 / 2, z]); balk([-W2, H2, z], [W2, H2, z]); }
  for (const x of [-W2, W2]) { balk([x, H2, -D2], [x, H2, D2]); balk([x, 0.2, -D2], [x, 0.2, D2]); }
  for (const x of [-W2, -W2 / 3, W2 / 3, W2]) { balk([x, H2, -D2], [x, NOK, 0]); balk([x, H2, D2], [x, NOK, 0]); }
  balk([-W2 - 0.6, NOK, 0], [W2 + 0.6, NOK, 0]);
  balk([-W2, 0, -D2], [-W2 / 3, H2 / 2, -D2], 0.32); // schoor
  balk([W2, 0, D2], [W2 / 3, H2 / 2, D2], 0.32);
  // de gouden ster in het skelet
  const kSter = new THREE.Group();
  const kSterMat = toonMaterial({ lit: PAL.goud, shade: 0xa9873d, ...kr });
  kSter.add(new THREE.Mesh(sterGeo, kSterMat));
  kSter.scale.setScalar(3.4);
  kSter.position.set(0, 18.5, 0);
  kGroep.add(kSter);
  // gloed om de ster
  const gloed = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uAan: { value: 0 }, uKleur: { value: hex(0xf2d58c) } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `uniform float uAan; uniform vec3 uKleur; varying vec2 vUv;
      void main(){ float d = length(vUv - 0.5) * 2.0; float a = (1.0 - smoothstep(0.0, 1.0, d)) * 0.5 * uAan; a += (1.0 - step(0.5, d)) * 0.12 * uAan; gl_FragColor = vec4(uKleur, a); }`,
  }));
  gloed.position.copy(kSter.position); gloed.renderOrder = 3;
  kGroep.add(gloed);
  // dunne lijnen van de ster naar de hoeken: de agent die meebouwt
  const lijnPunten = [];
  for (const [x, y, z] of [[-W2, H2, -D2], [W2, H2, D2], [-W2, 0.2, D2], [W2, 0.2, -D2], [0, NOK, 0]]) lijnPunten.push(kSter.position.clone(), new THREE.Vector3(x, y, z));
  const lijnGeo = new THREE.BufferGeometry().setFromPoints(lijnPunten);
  const lijnMat = new THREE.LineDashedMaterial({ color: new THREE.Color().setHex(0xd8b25a, THREE.LinearSRGBColorSpace), dashSize: 0.5, gapSize: 0.35, transparent: true, opacity: 0 });
  const lijnen = new THREE.LineSegments(lijnGeo, lijnMat);
  lijnen.computeLineDistances();
  kGroep.add(lijnen);

  function renderSkelet(dt) {
    const t = state.time;
    const cam = skelet.camera;
    const staand = state.aspect < 0.9;
    cam.fov = staand ? 50 : 30;
    cam.aspect = state.aspect;
    if (staand) { cam.position.set(0, 10, 70); cam.lookAt(0, 15, 0); }
    else { cam.position.set(-18, 9, 74); cam.lookAt(-16, 13, 0); }
    cam.updateProjectionMatrix();
    kGroep.position.set(staand ? 0 : 2, skelet.scroll * 7, 0);
    kGroep.rotation.y = skelet.draai - 0.5 + (reduced ? 0 : Math.sin(t * 0.15) * 0.06) - skelet.scroll * 0.3;
    kGroep.scale.setScalar(skelet.schaal);
    kMuis.rotation.y += (state.mx * 0.06 - kMuis.rotation.y) * Math.min(1, dt * 1.2);
    kMuis.rotation.x += (state.my * 0.025 - kMuis.rotation.x) * Math.min(1, dt * 1.2);
    // balken zetten zich neer: elke balk zakt vanuit de lucht op zijn plek
    const n = balken.length;
    balken.forEach((b, i) => {
      const q = Math.min(1, Math.max(0, (skelet.bouw * (n + 4) - i) / 4));
      const e = 1 - Math.pow(1 - q, 3);
      b.m.position.y = b.y + (1 - e) * 14;
      b.m.visible = q > 0;
    });
    kSter.rotation.y = reduced ? 0.4 : t * 0.6;
    kSter.scale.setScalar(3.4 * (0.4 + 0.6 * Math.min(1, skelet.bouw * 1.4)));
    kSter.position.y = 18.5 + (reduced ? 0 : Math.sin(t * 1.1) * 0.35);
    gloed.position.y = kSter.position.y;
    gloed.quaternion.copy(cam.quaternion);
    gloed.quaternion.premultiply(kGroep.quaternion.clone().multiply(kMuis.quaternion).invert());
    gloed.material.uniforms.uAan.value = skelet.bouw;
    kLand.update(t);
    lijnMat.opacity = Math.max(0, skelet.bouw - 0.6) / 0.4 * 0.8;
    postMat.uniforms.uNear.value = cam.near;
    postMat.uniforms.uFar.value = cam.far;
    renderer.setRenderTarget(rt);
    renderer.render(skelet.scene, cam);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  }

  /* ---------------- 06 · woningkaarten (Jähnig + Ter Braak) ---------------- */
  // Drie woningkaarten zweven boven het landschap. De bovenste swipet om de
  // beurt naar rechts (bewaren) en naar links (past niet), zoals op hun site.
  const kaarten = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(30, 1, 1, 900), draai: Math.PI * 0.5, schaal: 0.7, scroll: 0, aan: 0 };
  const jMuis = new THREE.Group(), jGroep = new THREE.Group();
  jMuis.add(jGroep); kaarten.scene.add(jMuis);
  // De kaarten zweven tussen golven van daken, boven een plattegrond van straten.
  const jLand = vulPlaat(kaarten.scene, { lucht: jtbLucht, vloer: jtbVloer, reveal: 'kaartEcht', revealKopie: 'kaartKopie' });
  // drie echte woningen van hun site, elk op een eigen kaart
  const kTexs = [jtbKaart0, jtbKaart1, jtbKaart2].map((src) => { const t = new THREE.TextureLoader().load(src); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t; });
  const kGeo = (() => {
    // afgeronde kaart, verhouding 460 x 634
    const w = 9.2, h = 12.68, r = 0.5, v = new THREE.Shape();
    v.moveTo(-w / 2 + r, -h / 2); v.lineTo(w / 2 - r, -h / 2); v.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    v.lineTo(w / 2, h / 2 - r); v.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); v.lineTo(-w / 2 + r, h / 2);
    v.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); v.lineTo(-w / 2, -h / 2 + r); v.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    const g = new THREE.ShapeGeometry(v, 6);
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
    return g;
  })();
  const kMats = kTexs.map((t) => flatMaterial({ map: t, reveal: 'kaartEcht', revealKopie: 'kaartKopie', fog: false, side: THREE.DoubleSide }));
  const achterMat = flatMaterial({ color: 0x2f3f9a, reveal: 'kaartEcht', revealKopie: 'kaartKopie', fog: false, side: THREE.DoubleSide });
  const stapel = [];
  for (let i = 0; i < 3; i++) {
    const kaart = new THREE.Group();
    const voor = new THREE.Mesh(kGeo, kMats[i]);
    const rug = new THREE.Mesh(kGeo, achterMat); rug.scale.set(1.04, 1.03, 1); rug.position.z = -0.12; // blauwe rand, kleur van hun site
    kaart.add(rug, voor);
    jGroep.add(kaart);
    stapel.push(kaart);
  }
  function legKaarten(t) {
    // cyclus van 3,2 s: even stilstaan, dan swipen
    const cyc = reduced ? 0 : t / 3.2;
    const n = Math.floor(cyc), f = cyc - n;
    const richting = n % 2 ? -1 : 1;
    const sw = Math.max(0, (f - 0.55) / 0.45);
    const e = sw * sw * (3 - 2 * sw);
    stapel.forEach((k, i) => {
      // plek in de stapel: 0 = boven
      const plek = (i - n % 3 + 3) % 3;
      const doorschuif = plek > 0 ? e : 0; // de rest schuift op als de bovenste weg is
      const p = plek - doorschuif;
      k.position.set(p * -1.6 * (plek === 2 ? -1 : 1) * 0.6, 14 + p * 0.25, -p * 0.9);
      k.rotation.set(0, 0, p * 0.07 * (plek === 2 ? -1 : 1));
      k.renderOrder = 10 - plek;
      if (plek === 0) {
        k.position.x += richting * e * 26;
        k.position.y += e * 3;
        k.rotation.z = -richting * e * 0.55;
      }
    });
  }

  function renderKaarten(dt) {
    const t = state.time;
    const cam = kaarten.camera;
    const staand = state.aspect < 0.9;
    cam.fov = staand ? 50 : 30;
    cam.aspect = state.aspect;
    if (staand) { cam.position.set(0, 16, 62); cam.lookAt(0, 27, 0); }
    else { cam.position.set(-14, 20, 70); cam.lookAt(-14, 14, 0); }
    cam.updateProjectionMatrix();
    jGroep.position.set(staand ? 0 : -1, kaarten.scroll * 7 - (staand ? 6 : 9), 0);
    jGroep.rotation.y = kaarten.draai - 0.22 - kaarten.scroll * 0.2;
    jGroep.scale.setScalar(kaarten.schaal * (staand ? 1.2 : 1.45));
    jMuis.rotation.y += (state.mx * 0.06 - jMuis.rotation.y) * Math.min(1, dt * 1.2);
    jMuis.rotation.x += (state.my * 0.025 - jMuis.rotation.x) * Math.min(1, dt * 1.2);
    legKaarten(t);
    jLand.update(t);
    postMat.uniforms.uNear.value = cam.near;
    postMat.uniforms.uFar.value = cam.far;
    renderer.setRenderTarget(rt);
    renderer.render(kaarten.scene, cam);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  }

  /* ---------------- camera ---------------- */
  // De camera staat stil. Alleen de wereld beweegt (onthulling, scrollen, muis).
  const state = {
    time: 0, aspect: 1, scroll: 0, scene: 'opening',
    draai: reduced ? 0 : Math.PI * 0.5, // indraaien bij de onthulling
    schaal: reduced ? 1 : 0.7,
    sterren: reduced ? 1 : 0,
    mx: 0, my: 0,
  };
  if (!reduced) { REVEAL.echt.value = -1; REVEAL.kopie.value = -1; }

  function shot() {
    if (state.aspect < 0.9) return { fov: 54, pos: [37, 3.0, 48], look: [17.5, 12.5, 4] };
    return { fov: 32, pos: [44, 4.2, 44], look: [10, 7.4, 0] };
  }
  function placeCamera() {
    const s = shot();
    camera.fov = s.fov;
    camera.position.set(...s.pos);
    camera.lookAt(...s.look);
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
    placeCamera();
    render(0);
  }

  const pivotW = new THREE.Vector3(), handW = new THREE.Vector3(), dirW = new THREE.Vector3(), zAs = new THREE.Vector3(0, 0, 1);
  function animateCrew(t, boot = boat, bemanning = crew, tempo = 2.1) {
    const ph = reduced ? 0.4 : t * tempo; // de bemanning roeit in maat
    bemanning.forEach((c) => {
      c.upper.rotation.z = Math.sin(ph) * 0.32 - 0.05;
      c.upper.updateMatrixWorld(true);
      handW.copy(c.handLocal);
      c.upper.localToWorld(handW);
      boot.worldToLocal(handW);
      pivotW.copy(c.pivot);
      pivotW.y += Math.max(0, Math.cos(ph)) * 0.1;
      pivotW.x += Math.sin(ph) * 0.18;
      dirW.subVectors(pivotW, handW).normalize();
      c.oar.position.copy(handW);
      c.oar.quaternion.setFromUnitVectors(zAs, dirW);
      c.oar.scale.set(1, 1, 3.4);
      c.blade.scale.set(1, 1, 1 / 3.4);
      c.blade.position.set(0, 0, 0.92);
    });
  }

  // Waar de wereld draait: rond de golf, niet rond de oorsprong van de zee.
  const spil = new THREE.Vector3(10, 0, 0);
  function render(dt) {
    state.time += dt;
    if (state.scene === 'tunnel') { renderTunnel(dt); return; }
    if (state.scene === 'zuilen') { renderZuilen(dt); return; }
    if (state.scene === 'abri') { renderAbri(dt); return; }
    if (state.scene === 'skelet') { renderSkelet(dt); return; }
    if (state.scene === 'kaarten') { renderKaarten(dt); return; }
    postMat.uniforms.uNear.value = camera.near;
    postMat.uniforms.uFar.value = camera.far;
    const t = state.time;
    seaMat.uniforms.uTime.value = t;
    starMat.uniforms.uTime.value = t;
    starMat.uniforms.uOpacity.value = state.sterren;
    postMat.uniforms.uTime.value = reduced ? 0 : t;

    // onthulling: draaien en groeien rond de golf; scrollen: rustig wegdrijven
    const sc = state.scroll;
    wereld.position.set(spil.x, spil.y, spil.z);
    wereld.rotation.set(sc * Math.PI * 0.06, state.draai - sc * Math.PI * 0.06, 0);
    wereld.scale.setScalar(state.schaal * (1 + 0.1 * sc));
    wereld.updateMatrix();
    wereld.position.add(new THREE.Vector3(-spil.x, -spil.y, -spil.z).applyEuler(wereld.rotation).multiplyScalar(wereld.scale.x));
    wereld.position.y += sc * 7;

    // muis: de scène kantelt een fractie mee, traag
    muis.rotation.y += (state.mx * 0.05 - muis.rotation.y) * Math.min(1, dt * 1.2);
    muis.rotation.x += (state.my * 0.03 - muis.rotation.x) * Math.min(1, dt * 1.2);

    boat.position.set(23.5, 0.15 + (reduced ? 0 : Math.sin(t * 1.2) * 0.12), 9);
    boat.rotation.z = reduced ? 0 : Math.sin(t * 0.9) * 0.025;
    boat.rotation.x = reduced ? 0 : Math.sin(t * 1.1 + 1) * 0.02;
    animateCrew(t);
    sun.lookAt(camera.position);
    for (const m of mist) {
      m.material.uniforms.uTime.value = reduced ? 0 : t;
      m.material.uniforms.uZicht.value = state.sterren;
      m.quaternion.copy(camera.quaternion); // altijd naar de kijker gekeerd
      m.quaternion.premultiply(wereld.quaternion.clone().invert());
    }

    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  }

  resize();

  return {
    state,
    ready,
    render,
    resize,
    tunnel,
    zuilen,
    abri,
    skelet,
    kaarten,
    verwijderKopie() {}, // niet meer nodig: het blauwe stadium zit in de materialen
    dispose() { renderer.dispose(); rt.dispose(); },
  };
}
