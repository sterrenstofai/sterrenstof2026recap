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
// iOS zet bij herladen of terugkeren soms toch de oude positie terug
const naarBoven = () => { if (document.body.classList.contains('is-locked')) window.scrollTo(0, 0); };
window.addEventListener('pageshow', naarBoven);
window.addEventListener('load', naarBoven);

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
if (window.visualViewport) window.visualViewport.addEventListener('resize', () => golf && golf.resize());
window.addEventListener('pointermove', (e) => {
  if (!golf || reduced) return;
  golf.state.mx = (e.clientX / innerWidth) * 2 - 1;
  golf.state.my = (e.clientY / innerHeight) * 2 - 1;
});

/* ---------- titel: diagonaal masker ---------- */
const masker = (el, a, b) => el.style.setProperty('--mask', `linear-gradient(-15deg, transparent ${a}%, black ${b}%)`);
const kicker = $('.opening__kicker');
const h1 = $('.opening__h1');
// titel vergelijken via de url: ?titel=tekst of ?titel=logo
{ const t = new URLSearchParams(location.search).get('titel'); if (t === 'tekst' || t === 'logo') $('#titelblok').dataset.titel = t; }

/* ---------- intro ---------- */
// Opbouw zoals gemeten in de referentie: alles op 0,75x snelheid.
// Startscherm weg (0,6 s) -> onthulling (6 s) -> titel via masker vanaf 25%.
// Startscherm: de tunnel draait al. Na de klik vaart de boot het licht in;
// als het scherm helemaal crème is, begint de opening.
if (golf && !reduced && !params.has('direct')) {
  golf.state.scene = 'tunnel';
  golf.tunnel.intro = true;
  // de golf trekt harder aan je als je de knop nadert
  const knop0 = $('#enter');
  knop0.addEventListener('pointerenter', () => gsap.to(golf.tunnel, { snelheid: 2.6, duration: 0.8, ease: 'power2.out' }));
  knop0.addEventListener('pointerleave', () => gsap.to(golf.tunnel, { snelheid: 1, duration: 1.2, ease: 'power2.out' }));
  // sterren delen hun materiaal met de opening; op het startscherm zichtbaar
  REVEAL.echt.value = 2; REVEAL.kopie.value = 2;
}

function intro() {
  $('#enter').style.pointerEvents = 'none';
  if (!golf) { opening(); return; }
  gsap.timeline()
    .to('.intro__in', { scale: 0.9, opacity: 0, duration: 0.6, ease: 'power2.in' }, 0)
    .to(golf.tunnel, { snelheid: 4, duration: 0.8, ease: 'power2.in' }, 0)
    .to(golf.tunnel, { uit: 1, duration: 1.4, ease: 'power2.in' }, 0.1)
    .add(() => {
      golf.state.scene = 'opening';
      golf.tunnel.intro = false;
      REVEAL.echt.value = -1; REVEAL.kopie.value = -1; // de opening onthult zichzelf weer
      golf.tunnel.uit = 0;
      golf.tunnel.snelheid = 1;
      opening();
    });
}

function opening() {
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } }).timeScale(0.75);
  tl.to('#intro', {
    autoAlpha: 0, duration: 0.6, ease: 'power2.inOut',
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
    .to(['.frame', '.hint', '.momenten', '.story-link'], { opacity: 1, duration: 1.2, ease: 'sine.out' }, '<30%')
    .add(() => {
      window.scrollTo(0, 0); document.body.classList.remove('is-locked');
      lenis.start();
    }, '<');
  setupScroll();
}

function zonderIntro() {
  $('#intro').remove();
  masker(h1, 0, 0);
  masker(kicker, -50, 0);
  gsap.set(['.frame', '.hint', '.momenten', '.story-link'], { opacity: 1 });
  REVEAL.echt.value = 2;
  REVEAL.kopie.value = 2;
  if (golf) { golf.verwijderKopie(); Object.assign(golf.state, { draai: 0, schaal: 1, sterren: 1 }); }
  window.scrollTo(0, 0); document.body.classList.remove('is-locked');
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
  // welke scène het canvas toont: de opening, de tunnel, of niets (als een sectie het bedekt)
  const zicht = { opening: true, reis: false, slo: false, ss: false, ex: false, jtb: false, slot: false };
  const kies = () => {
    renderen = zicht.opening || zicht.reis || zicht.slo || zicht.ss || zicht.ex || zicht.jtb || zicht.slot;
    if (golf) golf.state.scene = zicht.jtb ? 'kaarten' : zicht.ex ? 'skelet' : zicht.ss ? 'abri' : zicht.slo ? 'zuilen' : zicht.reis ? 'tunnel' : 'opening';
  };
  ScrollTrigger.create({ trigger: '#explorius', start: 'top bottom', end: 'bottom top', onToggle: (self) => { zicht.ex = self.isActive; kies(); } });
  // slot: terug bij de golf. De wereld zakt van boven terug op zijn plek.
  ScrollTrigger.create({
    trigger: '#slot', start: 'top bottom', end: 'bottom bottom',
    onToggle: (self) => { zicht.slot = self.isActive; kies(); },
    onUpdate: (self) => { if (golf && !reduced) golf.state.scroll = 1 - Math.min(1, self.progress * 1.6); },
  });
  setupSlot();
  setupExplorius();
  ScrollTrigger.create({ trigger: '#jtb', start: 'top bottom', end: 'bottom top', onToggle: (self) => { zicht.jtb = self.isActive; kies(); } });
  setupJtb();
  setupMerken();
  ScrollTrigger.create({ trigger: '#sheltersuit', start: 'top bottom', end: 'bottom top', onToggle: (self) => { zicht.ss = self.isActive; kies(); } });
  setupSheltersuit();
  ScrollTrigger.create({ trigger: '#slo', start: 'top bottom', end: 'bottom top', onToggle: (self) => { zicht.slo = self.isActive; kies(); } });
  setupSlo();
  ScrollTrigger.create({ trigger: '#opening', start: 'top bottom', end: 'bottom top', onToggle: (self) => { zicht.opening = self.isActive; kies(); } });
  ScrollTrigger.create({ trigger: '#reis', start: 'top bottom', end: 'bottom top', onToggle: (self) => { zicht.reis = self.isActive; kies(); } });
  setupReis();

  setupCijfers();
  setupMomenten();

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

/* ---------- teller: elk cijfer rolt in een eigen kolom ---------- */
function maakTeller(el) {
  const tekst = el.dataset.teller;
  el.setAttribute('aria-label', tekst);
  el.textContent = '';
  const wrap = document.createElement('span');
  wrap.className = 'teller';
  wrap.setAttribute('aria-hidden', 'true');
  const kolommen = [];
  for (const ch of tekst) {
    if (/[0-9]/.test(ch)) {
      const k = document.createElement('span');
      k.className = 'teller__kolom';
      // twee rondes cijfers, zodat het rollen langer duurt dan één stap
      for (let r = 0; r < 2; r++) for (let d = 0; d < 10; d++) { const s = document.createElement('span'); s.textContent = d; k.appendChild(s); }
      wrap.appendChild(k);
      kolommen.push({ k, doel: 10 + Number(ch) });
    } else {
      const v = document.createElement('span');
      v.className = 'teller__vast';
      v.textContent = ch;
      wrap.appendChild(v);
    }
  }
  el.appendChild(wrap);
  return kolommen;
}
// rollen in pixels: de hoogte van één cijfer wordt in de pagina gemeten
const stap = (c) => c.k.firstElementChild.offsetHeight; // zonder schaling van de ring
function rol(kolommen, vertraging = 0) {
  return gsap.fromTo(kolommen.map((c) => c.k), { y: 0 }, {
    y: (i) => -kolommen[i].doel * stap(kolommen[i]),
    duration: 2, ease: 'power3.out', stagger: 0.075, delay: vertraging,
  });
}

function setupCijfers() {
  const tellers = [...document.querySelectorAll('[data-teller]')].map((el) => ({ el, kolommen: maakTeller(el) }));
  if (reduced) {
    tellers.forEach((t) => t.kolommen.forEach((c) => gsap.set(c.k, { y: -c.doel * stap(c) })));
    return;
  }
  // bij binnenkomst: cirkels groeien vanuit het niets, het patroon zakt in, de cijfers rollen
  gsap.set(['.cijfers__label', '.cijfers__kop span', '.cijfers__item'], { opacity: 0, y: 14 });
  gsap.timeline({ scrollTrigger: { trigger: '.ring', start: 'top 75%' } })
    .from(['.ring__lijn--buiten', '.ring__patroon', '.ring__lijn--binnen'], { scale: 0, duration: 2, ease: 'expo.out', stagger: 0.2 }, 0)
    .from('.ring__patroon', { backgroundSize: '140%', duration: 2, ease: 'expo.out' }, 0)
    .from('.ring__in', { scale: 0, duration: 2, ease: 'expo.out' }, 0.5)
    .add(() => { const t = tellers.find((x) => x.el.classList.contains('ring__getal')); rol(t.kolommen); }, 0.5)
    .from(['.ring__boven', '.ring__onder'], { opacity: 0, duration: 1.5, ease: 'sine.out' }, 1.2);
  gsap.timeline({ scrollTrigger: { trigger: '.cijfers__tekst', start: 'top 75%' } })
    .to(['.cijfers__label', '.cijfers__kop span'], { opacity: 1, y: 0, duration: 1.6, ease: 'power3.out', stagger: 0.15 }, 0)
    .to('.cijfers__item', { opacity: 1, y: 0, duration: 1.6, ease: 'power3.out', stagger: 0.2 }, 0.5)
    .add(() => tellers.filter((x) => x.el.classList.contains('cijfers__getal')).forEach((t, i) => rol(t.kolommen, i * 0.2)), 0.6);
  // de ring draait langzaam mee met scrollen
  gsap.fromTo('.ring__patroon', { rotation: -25 }, {
    rotation: 35, ease: 'none',
    scrollTrigger: { trigger: '.ring', start: 'top bottom', end: 'bottom top', scrub: true },
  });
}

/* ---------- reis in de golf ---------- */
function setupReis() {
  const woord = $('#reisWoord');
  const woorden = ['Verandering.', 'Vernieuwing.', 'AI.', 'Samen erdoorheen.'];
  let nu = 0;
  const wissel = (i) => {
    if (i === nu) return;
    nu = i;
    woord.textContent = woorden[i];
    if (reduced) return;
    const split = SplitText.create(woord, { type: 'chars' });
    gsap.from(split.chars, { opacity: 0, duration: 0.9, ease: 'power1.out', stagger: 0.03, onComplete: () => split.revert() });
  };
  ScrollTrigger.create({
    trigger: '#reis', start: 'top top', end: 'bottom bottom', scrub: true,
    onUpdate: (self) => {
      const p = self.progress;
      wissel(p < 0.22 ? 0 : p < 0.44 ? 1 : p < 0.66 ? 2 : 3);
      if (!golf) return;
      // aan het eind vaar je het licht in
      golf.tunnel.uit = Math.min(1, Math.max(0, (p - 0.78) / 0.22));
      // harder scrollen = sneller varen
      golf.tunnel.snelheid = 1 + Math.min(3, Math.abs(self.getVelocity()) / 1200);
    },
  });
  // de vaart zakt rustig terug naar normaal
  gsap.ticker.add(() => { if (golf) golf.tunnel.snelheid += (1 - golf.tunnel.snelheid) * 0.04; });
  // het woord vervaagt op het laatst in het licht
  gsap.to('.reis__midden', { opacity: 0, ease: 'none', scrollTrigger: { trigger: '#reis', start: '82% bottom', end: 'bottom bottom', scrub: true } });
}

/* ---------- 04 · SLO ---------- */
function setupSlo() {
  const z = golf && golf.zuilen;
  const aanzetten = () => {
    if (!z) return;
    // de schermen flikkeren aan, zoals echte schermen
    gsap.timeline()
      .to(z, { aan: 0.5, duration: 0.08 }).to(z, { aan: 0.1, duration: 0.08 })
      .to(z, { aan: 0.8, duration: 0.1 }).to(z, { aan: 0.35, duration: 0.12 })
      .to(z, { aan: 1, duration: 0.9, ease: 'power2.out' });
  };
  if (reduced || !z) {
    if (z) { REVEAL.zuilEcht.value = 2; REVEAL.zuilKopie.value = 2; Object.assign(z, { draai: 0, schaal: 1, aan: 1 }); }
  } else {
    // dezelfde onthulling als de opening: effen blauw, ruis, indraaien; op 0,75x
    const tl = gsap.timeline({ paused: true, defaults: { duration: 6, ease: 'power4.out' } }).timeScale(0.75)
      .fromTo(REVEAL.zuilKopie, { value: -0.85 }, { value: 1.2 }, 0)
      .fromTo(REVEAL.zuilEcht, { value: -0.85 }, { value: 1.2 }, 0.3)
      .fromTo(z, { draai: Math.PI * 0.5 }, { draai: 0, duration: 3 }, 0)
      .fromTo(z, { schaal: 0.7 }, { schaal: 1, duration: 3, ease: 'power4.inOut' }, 0)
      .add(aanzetten, 2.2);
    ScrollTrigger.create({ trigger: '#slo', start: 'top 85%', once: true, onEnter: () => tl.play() });
    ScrollTrigger.create({ trigger: '#slo', start: 'top top', end: 'bottom top', scrub: true, onUpdate: (self) => { z.scroll = self.progress; } });
  }

  // tekst: cirkel tekent zichzelf, kop per letter
  if (!reduced) {
    const blok = $('#slo .moment__tekst');
    const lijn = blok.querySelector('.index__lijn');
    const omtrek = 2 * Math.PI * 28;
    lijn.style.strokeDasharray = omtrek;
    gsap.set(lijn, { strokeDashoffset: omtrek });
    const kop = SplitText.create('#slo-kop', { type: 'words, chars' });
    gsap.set([kop.chars, blok.querySelector('.index__nr')], { opacity: 0 });
    gsap.set([blok.querySelector('.kaart__kicker'), ...blok.querySelectorAll('.moment__regel')], { opacity: 0, y: 12 });
    gsap.timeline({ scrollTrigger: { trigger: blok, start: 'top 80%' } })
      .to(lijn, { strokeDashoffset: 0, duration: 2, ease: 'power3.inOut' }, 0)
      .from(blok.querySelector('.index__svg'), { rotation: -360, duration: 2, ease: 'power3.inOut', transformOrigin: '50% 50%' }, 0)
      .to(blok.querySelector('.index__nr'), { opacity: 1, duration: 0.8 }, 1)
      .to(blok.querySelector('.kaart__kicker'), { opacity: 1, y: 0, duration: 1.2, ease: 'power3.out' }, 0.5)
      .to(kop.chars, { opacity: 1, duration: 2, ease: 'power1.out', stagger: 0.02 }, 0.7)
      .to(blok.querySelectorAll('.moment__regel'), { opacity: 1, y: 0, duration: 1.6, ease: 'power3.out', stagger: 0.2 }, 1.4);

    // het echte werk opent zich van onder naar boven
    gsap.utils.toArray('#slo-werk .werk__media').forEach((m, i) => {
      gsap.fromTo(m, { clipPath: 'inset(100% 0% 0% 0%)' }, {
        clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: 'power3.out', delay: i * 0.15,
        scrollTrigger: { trigger: m, start: 'top 85%' },
      });
      gsap.fromTo(m.parentElement, { y: 40 + i * 30 }, { y: -20 - i * 30, ease: 'none', scrollTrigger: { trigger: '#slo-werk', start: 'top bottom', end: 'bottom top', scrub: true } });
    });
  }
  // video's in het echte werk spelen alleen als ze in beeld zijn
  for (const video of document.querySelectorAll('.werk video, .uitje video')) {
  ScrollTrigger.create({
    trigger: video, start: 'top bottom', end: 'bottom top',
    onToggle: (self) => {
      if (self.isActive && !reduced) { video.preload = 'auto'; video.play().catch(() => {}); } else { video.pause(); video.muted = true; }
    },
  });
  }
}

/* ---------- video met geluid: aanwijzen (muis) of tikken (telefoon) ---------- */
for (const blok of document.querySelectorAll('.uitje__video')) {
  const v = blok.querySelector('video'), knop = blok.querySelector('.uitje__geluid');
  let vast = false; // na een klik blijft het geluid aan, ook als de muis weggaat
  const toon = () => { knop.setAttribute('aria-pressed', String(!v.muted)); knop.querySelector('.uitje__geluid-tekst').textContent = v.muted ? 'Geluid uit' : 'Geluid aan'; };
  const zet = (aan) => {
    v.muted = !aan;
    // zonder eerdere klik op de pagina mag de browser geen geluid afspelen: dan stil verder
    if (aan) v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
  };
  v.addEventListener('volumechange', toon);
  if (window.matchMedia('(hover: hover)').matches) {
    blok.addEventListener('mouseenter', () => zet(true));
    blok.addEventListener('mouseleave', () => { if (!vast) zet(false); });
  }
  knop.addEventListener('click', () => { vast = v.muted; zet(v.muted); });
}

/* ---------- tekst van een moment: cirkel tekent zich, kop per letter ---------- */
function momentTekst(sectie) {
  if (reduced) return;
  const blok = $(sectie + ' .moment__tekst');
  const lijn = blok.querySelector('.index__lijn');
  const omtrek = 2 * Math.PI * 28;
  lijn.style.strokeDasharray = omtrek;
  gsap.set(lijn, { strokeDashoffset: omtrek });
  const kop = SplitText.create(blok.querySelector('.moment__kop'), { type: 'words, chars' });
  gsap.set([kop.chars, blok.querySelector('.index__nr')], { opacity: 0 });
  gsap.set([blok.querySelector('.kaart__kicker'), ...blok.querySelectorAll('.moment__regel')], { opacity: 0, y: 12 });
  gsap.timeline({ scrollTrigger: { trigger: blok, start: 'top 80%' } })
    .to(lijn, { strokeDashoffset: 0, duration: 2, ease: 'power3.inOut' }, 0)
    .from(blok.querySelector('.index__svg'), { rotation: -360, duration: 2, ease: 'power3.inOut', transformOrigin: '50% 50%' }, 0)
    .to(blok.querySelector('.index__nr'), { opacity: 1, duration: 0.8 }, 1)
    .to(blok.querySelector('.kaart__kicker'), { opacity: 1, y: 0, duration: 1.2, ease: 'power3.out' }, 0.5)
    .to(kop.chars, { opacity: 1, duration: 2, ease: 'power1.out', stagger: 0.02 }, 0.7)
    .to(blok.querySelectorAll('.moment__regel'), { opacity: 1, y: 0, duration: 1.6, ease: 'power3.out', stagger: 0.2 }, 1.4);
}
function werkOpent(sectie) {
  if (reduced) return;
  gsap.utils.toArray(sectie + ' .werk__media').forEach((m, i) => {
    gsap.fromTo(m, { clipPath: 'inset(100% 0% 0% 0%)' }, {
      clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: 'power3.out', delay: i * 0.15,
      scrollTrigger: { trigger: m, start: 'top 85%' },
    });
    gsap.fromTo(m.parentElement, { y: 40 + i * 30 }, { y: -20 - i * 30, ease: 'none', scrollTrigger: { trigger: sectie, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
}

/* ---------- 05 · Sheltersuit ---------- */
function setupSheltersuit() {
  const a = golf && golf.abri;
  if (reduced || !a) {
    if (a) { REVEAL.abriEcht.value = 2; REVEAL.abriKopie.value = 2; Object.assign(a, { draai: 0, schaal: 1, aan: 1 }); }
  } else {
    const tl = gsap.timeline({ paused: true, defaults: { duration: 6, ease: 'power4.out' } }).timeScale(0.75)
      .fromTo(REVEAL.abriKopie, { value: -0.85 }, { value: 1.2 }, 0)
      .fromTo(REVEAL.abriEcht, { value: -0.85 }, { value: 1.2 }, 0.3)
      .fromTo(a, { draai: Math.PI * 0.5 }, { draai: 0, duration: 3 }, 0)
      .fromTo(a, { schaal: 0.7 }, { schaal: 1, duration: 3, ease: 'power4.inOut' }, 0)
      .to(a, { aan: 1, duration: 2.5, ease: 'power2.out' }, 2.2);
    ScrollTrigger.create({ trigger: '#sheltersuit', start: 'top 85%', once: true, onEnter: () => tl.play() });
    ScrollTrigger.create({ trigger: '#sheltersuit', start: 'top top', end: 'bottom top', scrub: true, onUpdate: (self) => { a.scroll = self.progress; } });
  }
  momentTekst('#sheltersuit');
  werkOpent('#ss-werk');
}

/* ---------- 06 · Explorius ---------- */
function setupExplorius() {
  const k = golf && golf.skelet;
  if (reduced || !k) {
    if (k) { REVEAL.skeletEcht.value = 2; REVEAL.skeletKopie.value = 2; Object.assign(k, { draai: 0, schaal: 1, bouw: 1 }); }
  } else {
    // vloerplaat verschijnt zoals de andere scènes; daarna bouwt het skelet zich op
    const tl = gsap.timeline({ paused: true, defaults: { duration: 6, ease: 'power4.out' } }).timeScale(0.75)
      .fromTo(REVEAL.skeletKopie, { value: -0.85 }, { value: 1.2 }, 0)
      .fromTo(REVEAL.skeletEcht, { value: -0.85 }, { value: 1.2 }, 0.3)
      .fromTo(k, { draai: Math.PI * 0.5 }, { draai: 0, duration: 3 }, 0)
      .fromTo(k, { schaal: 0.7 }, { schaal: 1, duration: 3, ease: 'power4.inOut' }, 0)
      .fromTo(k, { bouw: 0 }, { bouw: 1, duration: 4.5, ease: 'power1.inOut' }, 0.6);
    ScrollTrigger.create({ trigger: '#explorius', start: 'top 85%', once: true, onEnter: () => tl.play() });
    ScrollTrigger.create({ trigger: '#explorius', start: 'top top', end: 'bottom top', scrub: true, onUpdate: (self) => { k.scroll = self.progress; } });
  }
  momentTekst('#explorius');
}

/* ---------- 06 · Jähnig + Ter Braak ---------- */
function setupJtb() {
  const k = golf && golf.kaarten;
  if (reduced || !k) {
    if (k) { REVEAL.kaartEcht.value = 2; REVEAL.kaartKopie.value = 2; Object.assign(k, { draai: 0, schaal: 1, aan: 1 }); }
  } else {
    const tl = gsap.timeline({ paused: true, defaults: { duration: 6, ease: 'power4.out' } }).timeScale(0.75)
      .fromTo(REVEAL.kaartKopie, { value: -0.85 }, { value: 1.2 }, 0)
      .fromTo(REVEAL.kaartEcht, { value: -0.85 }, { value: 1.2 }, 0.3)
      .fromTo(k, { draai: Math.PI * 0.5 }, { draai: 0, duration: 3 }, 0)
      .fromTo(k, { schaal: 0.7 }, { schaal: 1, duration: 3, ease: 'power4.inOut' }, 0)
      .fromTo(k, { aan: 0 }, { aan: 1, duration: 3, ease: 'power2.out' }, 1.5);
    ScrollTrigger.create({ trigger: '#jtb', start: 'top 85%', once: true, onEnter: () => tl.play() });
    ScrollTrigger.create({ trigger: '#jtb', start: 'top top', end: 'bottom top', scrub: true, onUpdate: (self) => { k.scroll = self.progress; } });
  }
  momentTekst('#jtb');
  werkOpent('#jtb-werk');
}

/* ---------- 07 t/m 10 · vier merken ---------- */
function setupMerken() {
  if (reduced) return;
  const kop = SplitText.create('#merken-kop', { type: 'words, chars' });
  gsap.set(kop.chars, { opacity: 0 });
  gsap.to(kop.chars, { opacity: 1, duration: 2, ease: 'power1.out', stagger: 0.02, scrollTrigger: { trigger: '#merken-kop', start: 'top 80%' } });
  gsap.utils.toArray('.case').forEach((c) => {
    const lijn = c.querySelector('.index__lijn');
    const omtrek = 2 * Math.PI * 28;
    lijn.style.strokeDasharray = omtrek;
    gsap.set(lijn, { strokeDashoffset: omtrek });
    gsap.set([c.querySelector('.index__nr'), c.querySelector('.case__naam'), c.querySelector('.case__regel'), c.querySelector('.case__link')], { opacity: 0, y: 12 });
    gsap.timeline({ scrollTrigger: { trigger: c, start: 'top 75%' } })
      .to(lijn, { strokeDashoffset: 0, duration: 2, ease: 'power3.inOut' }, 0)
      .from(c.querySelector('.index__svg'), { rotation: -360, duration: 2, ease: 'power3.inOut', transformOrigin: '50% 50%' }, 0)
      .to(c.querySelector('.index__nr'), { opacity: 1, y: 0, duration: 0.8 }, 1)
      .to([c.querySelector('.case__naam'), c.querySelector('.case__regel'), c.querySelector('.case__link')], { opacity: 1, y: 0, duration: 1.6, ease: 'power3.out', stagger: 0.15 }, 0.5)
      .fromTo(c.querySelector('.case__groot .case__media'), { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: 'power3.out' }, 0.1)
      .fromTo(c.querySelector('.case__klein .case__media'), { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.6, ease: 'power3.out' }, 0.45);
    // het kleine beeld schuift trager mee dan het grote
    gsap.fromTo(c.querySelector('.case__klein'), { y: 60 }, { y: -60, ease: 'none', scrollTrigger: { trigger: c, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
}

/* ---------- 11 en 12 ---------- */
function setupSlot() {
  // delen: het deelmenu van de telefoon, anders de link kopiëren
  const knop = $('#deel');
  knop.addEventListener('click', async () => {
    const data = { title: 'Twaalf gezichten op 2026', text: 'Het jaar van Sterrenstof in twaalf beelden.', url: location.origin + location.pathname };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(data.url);
      knop.textContent = 'Link gekopieerd';
      setTimeout(() => { knop.textContent = 'Deel dit jaaroverzicht'; }, 2400);
    } catch (e) { /* gebruiker brak af */ }
  });
  if (reduced) return;
  // achter de schermen: de polaroids vallen één voor één op tafel
  gsap.from('.polaroid', {
    y: -140, opacity: 0, rotation: (i) => (i % 2 ? 22 : -22), duration: 1.1, ease: 'back.out(1.4)', stagger: 0.16,
    scrollTrigger: { trigger: '.schermen', start: 'top 75%' },
  });
  // aan wal: titel en regels komen binnen
  const blok = $('.wal__kop');
  const lijn = blok.querySelector('.index__lijn');
  const omtrek = 2 * Math.PI * 28;
  lijn.style.strokeDasharray = omtrek;
  gsap.set(lijn, { strokeDashoffset: omtrek });
  const kop = SplitText.create('#wal-kop', { type: 'words, chars' });
  gsap.set([kop.chars, blok.querySelector('.index__nr'), blok.querySelector('.kaart__kicker')], { opacity: 0 });
  gsap.timeline({ scrollTrigger: { trigger: blok, start: 'top 80%' } })
    .to(lijn, { strokeDashoffset: 0, duration: 2, ease: 'power3.inOut' }, 0)
    .from(blok.querySelector('.index__svg'), { rotation: -360, duration: 2, ease: 'power3.inOut', transformOrigin: '50% 50%' }, 0)
    .to([blok.querySelector('.index__nr'), blok.querySelector('.kaart__kicker')], { opacity: 1, duration: 1 }, 0.8)
    .to(kop.chars, { opacity: 1, duration: 2, ease: 'power1.out', stagger: 0.02 }, 0.7);
  gsap.utils.toArray('.uitje').forEach((u) => {
    gsap.from(u.children, { opacity: 0, y: 18, duration: 1.4, ease: 'power3.out', stagger: 0.1, scrollTrigger: { trigger: u, start: 'top 82%' } });
    // de lijn boven elk uitje tekent zich van links naar rechts
    gsap.fromTo(u, { borderTopColor: 'rgba(251,246,234,0)' }, { borderTopColor: 'rgba(251,246,234,.3)', duration: 1.2, scrollTrigger: { trigger: u, start: 'top 85%' } });
  });
  // slot: eerst de regel, dan de vraag per letter, dan de knoppen
  const vraag = SplitText.create('#slot-kop', { type: 'words, chars' });
  gsap.set(vraag.chars, { opacity: 0 });
  gsap.set(['.slot__kicker', '.slot__regel', '.slot__knoppen'], { opacity: 0, y: 14 });
  gsap.timeline({ scrollTrigger: { trigger: '#slot', start: 'top 20%' } })
    .to(['.slot__kicker', '.slot__regel'], { opacity: 1, y: 0, duration: 1.6, ease: 'power3.out', stagger: 0.2 }, 0)
    .to(vraag.chars, { opacity: 1, duration: 2, ease: 'power1.out', stagger: 0.04 }, 1)
    .to('.slot__knoppen', { opacity: 1, y: 0, duration: 1.4, ease: 'power3.out' }, 2.2);
}

/* ---------- momenten: welke stip is aan ---------- */
function setupMomenten() {
  const stippen = [...document.querySelectorAll('.momenten__stippen li')];
  const zet = (i) => stippen.forEach((s, k) => s.classList.toggle('is-nu', k === i));
  [['#opening', 0], ['#kaart', 0], ['#blauw', 1], ['#reis', 1], ['#slo', 2], ['#slo-werk', 2], ['#sheltersuit', 3], ['#ss-werk', 3], ['#explorius', 4], ['#jtb', 5], ['#jtb-werk', 5], ['.case:nth-of-type(1)', 6], ['.case:nth-of-type(2)', 7], ['.case:nth-of-type(3)', 8], ['.case:nth-of-type(4)', 9], ['#wal', 10], ['#slot', 11]].forEach(([sel, i]) => {
    ScrollTrigger.create({ trigger: sel, start: 'top 50%', end: 'bottom 50%', onToggle: (self) => self.isActive && zet(i) });
  });
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#intro') && !$('#enter').disabled) $('#enter').click();
});
