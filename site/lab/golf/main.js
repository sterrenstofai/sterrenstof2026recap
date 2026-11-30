// Proefpagina voor het golfmodel: vlakke kleuren zonder licht, zoals in de
// referentie. De contourlijnen zitten in het model (omgekeerde schil).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#1f3f7a');
scene.fog = new THREE.Fog('#3a62a0', 80, 320);
const camera = new THREE.PerspectiveCamera(34, 1, 0.3, 800);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;

// zee als eenvoudig vlak, zodat de voet van de golf ergens op staat
const sea = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshBasicMaterial({ color: '#183668' }));
sea.rotation.x = -Math.PI / 2;
sea.position.y = -0.05;
scene.add(sea);

const draco = new DRACOLoader();
draco.setDecoderPath('/draco/');
const loader = new GLTFLoader();
loader.setDRACOLoader(draco);
loader.load('/models/golf.glb', (gltf) => {
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const flat = mats.map((m) => new THREE.MeshBasicMaterial({
      map: m.map || null,
      color: m.map ? 0xffffff : m.color,
      side: m.side,
      fog: true,
    }));
    o.material = Array.isArray(o.material) ? flat : flat[0];
  });
  scene.add(gltf.scene);
});

const shots = {
  opening: { pos: [30, 3.2, 26], look: [5, 7.5, -2] },
  profiel: { pos: [5, 7, 46], look: [5, 7, 0] },
  kuif: { pos: [20, 5, 12], look: [9, 8, -2] },
  boven: { pos: [10, 45, 30], look: [0, 4, -4] },
};
function setShot(name) {
  const s = shots[name];
  camera.position.set(...s.pos);
  controls.target.set(...s.look);
  controls.update();
  document.querySelectorAll('[data-shot]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.shot === name)));
}
document.querySelectorAll('[data-shot]').forEach((b) => b.addEventListener('click', () => setShot(b.dataset.shot)));
const start = new URLSearchParams(location.search).get('shot') || 'opening';
setShot(shots[start] ? start : 'opening');

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w / h < 0.9 ? 54 : 34;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
