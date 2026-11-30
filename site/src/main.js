import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { createGolf, REVEAL } from './golf.js';

gsap.registerPlugin(ScrollTrigger, SplitText);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = window.matchMedia('(max-width: 760px), (pointer: coarse)').matches;
const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

/* ---------- smooth scroll ---------- */
const lenis = new Lenis({ smoothWheel: !reduced });
lenis.stop();
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((t) => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);

/* ---------- 3D ---------- */
let golf = null;
try {
  golf = createGolf($('#golf'), { small, reduced });
} catch (err) {
  console.warn('WebGL niet beschikbaar', err);
}
let renderen = true;
gsap.ticker.add((time, deltaMs) => {
  if (golf && renderen) golf.render(Math.min(deltaMs, 50) / 1000);
});
window.addEventListener('resize', () => golf && golf.resize());
window.addEventListener('pointermove', (e) => {
  if (!golf || reduced) return;
  golf.state.mx = (e.clientX / innerWidth) * 2 - 1;
  golf.state.my = (e.clientY / innerHeight) * 2 - 1;
});

/* ---------- titel: diagonaal masker ---------- */
const masker = (el, a, b) => el.style.setProperty('--mask', `linear-gradient(-15deg, transparent ${a}%, black ${b}%)`);
const kicker = $('.opening__kicker');
const h1 = $('.opening__h1');

/* ---------- intro ---------- */
// Opbouw zoals gemeten in de referentie: alles op 0,75x snelheid.
// Startscherm weg (0,6 s) -> onthulling (6 s) -> titel via masker vanaf 25%.
function intro() {
  $('#enter').style.pointerEvents = 'none';
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } }).timeScale(0.75);
  tl.to('#intro', {
    autoAlpha: 0, scale: 1.1, duration: 0.6, ease: 'power2.inOut',
    onComplete: () => $('#intro').remove(),
  });
  const r = gsap.timeline({ defaults: { duration: 6, ease: 'power4.out' } });
  if (golf) {
    r.fromTo(REVEAL.kopie, { value: -0.85 }, { value: 1.2 }, 0)
      .fromTo(REVEAL.echt, { value: -0.85 }, { value: 1.2, onComplete: () => golf.verwijderKopie() }, 0.3)
      .fromTo(golf.state, { draai: Math.PI * 0.5 }, { draai: 0, duration: 3 }, 0)
      .fromTo(golf.state, { schaal: 0.7 }, { schaal: 1, duration: 3, ease: 'power4.inOut' }, 0)
      .fromTo(golf.state, { sterren: 0 }, { sterren: 1, duration: 3, ease: 'power4.inOut' }, 1.2);
  }
  tl.add(r);
  // titel: masker over 6 s, kopje over 3 s; vaste elementen faden in
  const m = { a: 100, b: 150 };
  const mk = { a: 100, b: 150 };
  tl.to(m, { a: 0, b: 0, duration: 6, ease: 'power3.out', onUpdate: () => masker(h1, m.a, m.b) }, '<25%')
    .to(mk, { a: -50, b: 0, duration: 3, ease: 'sine.out', onUpdate: () => masker(kicker, mk.a, mk.b) }, '<')
    .to(['.frame', '.hint', '.momenten'], { opacity: 1, duration: 1.2, ease: 'sine.out' }, '<30%')
    .add(() => {
      document.body.classList.remove('is-locked');
      lenis.start();
    }, '<');
  setupScroll();
}

function zonderIntro() {
  $('#intro').remove();
  masker(h1, 0, 0);
  masker(kicker, -50, 0);
  gsap.set(['.frame', '.hint', '.momenten'], { opacity: 1 });
  REVEAL.echt.value = 2;
  REVEAL.kopie.value = 2;
  if (golf) { golf.verwijderKopie(); Object.assign(golf.state, { draai: 0, schaal: 1, sterren: 1 }); }
  document.body.classList.remove('is-locked');
  lenis.start();
  setupScroll();
}

const klaar = golf ? golf.ready : Promise.resolve();
klaar.then(() => {
  const knop = $('#enter');
  knop.disabled = false;
  if (reduced || params.has('direct')) { zonderIntro(); return; }
  knop.addEventListener('click', intro, { once: true });
  knop.focus({ preventScroll: true });
});

/* ---------- scrollen (niets wordt vastgezet) ---------- */
let scrollKlaar = false;
function setupScroll() {
  if (scrollKlaar) return;
  scrollKlaar = true;

  // 1. opening: de wereld drijft omhoog en kantelt; de titel zakt en vervaagt
  if (!reduced) {
    const tl = gsap.timeline({ paused: true, defaults: { duration: 1, ease: 'none' } })
      .to('#titelblok', { y: '80svh', opacity: 0, duration: 0.85 }, 0)
      .to('.hint', { opacity: 0, duration: 0.2 }, 0);
    ScrollTrigger.create({
      trigger: '#opening', start: 'top top', end: 'bottom top', scrub: true,
      onUpdate: (self) => { if (golf) golf.state.scroll = self.progress; tl.progress(self.progress); },
    });
  }
  // het canvas hoeft niet te renderen als de kaart het helemaal bedekt
  ScrollTrigger.create({
    trigger: '#kaart', start: 'top top', end: 'max',
    onToggle: (self) => { renderen = !self.isActive; },
  });

  // 2. kaart: cirkel tekent zichzelf terwijl hij ronddraait; tekst per letter
  const lijn = $('.index__lijn');
  const omtrek = 2 * Math.PI * 28;
  lijn.style.strokeDasharray = omtrek;
  const split = SplitText.create('#citaat', { type: 'words, chars', wordsClass: 'w' });
  if (reduced) return;
  gsap.set(lijn, { strokeDashoffset: omtrek });
  gsap.set('.index__nr', { opacity: 0 });
  gsap.set(split.chars, { opacity: 0 });
  gsap.set('.kaart__kicker', { opacity: 0 });
  gsap.timeline({ scrollTrigger: { trigger: '.index', start: 'top 80%' } })
    .to(lijn, { strokeDashoffset: 0, duration: 2, ease: 'power3.inOut' }, 0)
    .from('.index__svg', { rotation: -360, duration: 2, ease: 'power3.inOut', transformOrigin: '50% 50%' }, 0)
    .to('.index__nr', { opacity: 1, duration: 0.8 }, 1)
    .to('.kaart__kicker', { opacity: 1, duration: 1.2, ease: 'sine.out' }, 0.6);
  gsap.to(split.chars, {
    opacity: 1, duration: 2, ease: 'power1.out', stagger: 0.02,
    scrollTrigger: { trigger: '#citaat', start: 'top 80%' },
  });

  // 3. blauw: het bolletje springt op, de waaierlijnen tekenen zich vanuit het bolletje
  gsap.from('.bol', { scale: 0, duration: 2, ease: 'expo.out', scrollTrigger: { trigger: '.blauw', start: 'top 95%' } });
  const paden = gsap.utils.toArray('.waaier path');
  paden.forEach((p) => { const l = p.getTotalLength(); p.style.strokeDasharray = l; p.style.strokeDashoffset = l; });
  gsap.to(paden, { strokeDashoffset: 0, duration: 2.4, ease: 'power3.inOut', stagger: 0.12, scrollTrigger: { trigger: '.blauw', start: 'top 70%' } });
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#intro') && !$('#enter').disabled) $('#enter').click();
});
