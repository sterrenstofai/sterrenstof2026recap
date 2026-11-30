import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { createGolf } from './golf.js';

gsap.registerPlugin(ScrollTrigger, SplitText);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = window.matchMedia('(max-width: 760px), (pointer: coarse)').matches;
const $ = (s) => document.querySelector(s);

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

/* ---------- smooth scroll ---------- */
const lenis = new Lenis({ duration: 1.25, smoothWheel: !reduced, wheelMultiplier: 0.9 });
lenis.stop();
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((t) => lenis.raf(t * 1000));
gsap.ticker.lagSmoothing(0);

/* ---------- 3D ---------- */
let golf = null;
try {
  golf = createGolf($('#golf'), { small, reduced });
} catch (err) {
  // zonder WebGL blijft de pagina leesbaar; de opening wordt dan effen blauw
  console.warn('WebGL niet beschikbaar', err);
}
let golfVisible = true;
gsap.ticker.add((time, deltaMs) => {
  if (!golf || !golfVisible) return;
  golf.render(Math.min(deltaMs, 50) / 1000);
});
window.addEventListener('resize', () => golf && golf.resize());

/* ---------- veeg: drie blauwe golfbanden ---------- */
const sweepPaths = [...document.querySelectorAll('#sweep path')];
function band(top, phase, amp, curl) {
  // bovenrand als golf met een overhellende kam; onderrand ver eronder
  let d = `M -5 ${top + 140} L -5 ${top}`;
  for (let x = -5; x <= 105; x += 5) {
    const y = top + Math.sin(x * 0.09 + phase) * amp - Math.max(0, Math.sin(x * 0.045 + phase * 0.7)) * curl;
    d += ` L ${x} ${y.toFixed(2)}`;
  }
  return d + ` L 105 ${top + 140} Z`;
}
const sweep = { a: 120, b: 135, c: 150, ph: 0 };
function drawSweep() {
  sweepPaths[0].setAttribute('d', band(sweep.a, sweep.ph, 3, 9));
  sweepPaths[1].setAttribute('d', band(sweep.b, sweep.ph + 1.7, 4, 7));
  sweepPaths[2].setAttribute('d', band(sweep.c, sweep.ph + 3.1, 3, 6));
}
drawSweep();

/* ---------- titel ---------- */
const words = gsap.utils.toArray('.opening__h1 .w');
gsap.set(words, { opacity: 0, y: 14, letterSpacing: '0.7em' });

function showTitle(instant) {
  const tl = gsap.timeline();
  const d = instant ? 0 : 1;
  tl.to('.opening__kicker', { opacity: 0.85, duration: 0.9 * d, ease: 'power2.out' })
    .to(words, { opacity: 1, y: 0, letterSpacing: '0.42em', duration: 1.6 * d, ease: 'expo.out', stagger: 0.12 * d }, `<${0.25 * d}`)
    .to(['.frame', '.hint'], { opacity: 1, duration: 0.8 * d }, `<${0.5 * d}`);
  return tl;
}

/* ---------- start ---------- */
function enter() {
  $('#enter').disabled = true;
  if (reduced) {
    $('#intro').remove();
    $('#sweep').remove();
    document.body.classList.remove('is-locked');
    showTitle(true);
    lenis.start();
    setupScroll();
    return;
  }
  const tl = gsap.timeline();
  tl.set('#sweep', { visibility: 'visible' })
    .to('.intro__in', { opacity: 0, y: -10, duration: 0.5, ease: 'power2.in' }, 0)
    .to(sweep, { a: -150, duration: 2.0, ease: 'power3.inOut', onUpdate: drawSweep }, 0.1)
    .to(sweep, { b: -150, duration: 2.1, ease: 'power3.inOut' }, 0.26)
    .to(sweep, { c: -150, duration: 2.2, ease: 'power3.inOut' }, 0.42)
    .to(sweep, { ph: 4, duration: 2.6, ease: 'none' }, 0.1)
    // het papier verdwijnt pas als de banden het scherm bedekken
    .add(() => { $('#intro').style.visibility = 'hidden'; }, 1.05);

  // de daling: van tussen de sterren naar het water
  if (golf) {
    golf.state.intro = 0;
    tl.to(golf.state, { intro: 1, duration: 4.6, ease: 'none' }, 0.85);
  }
  tl.add(() => {
    $('#intro').remove();
    $('#sweep').remove();
  }, 2.4)
    .add(showTitle(false), 4.4)
    .add(() => {
      document.body.classList.remove('is-locked');
      lenis.start();
      setupScroll();
    }, 4.9);
}
$('#enter').addEventListener('click', enter, { once: true });

// ?direct slaat het startscherm over (handig bij het nakijken)
const params = new URLSearchParams(location.search);
if (params.has('direct')) {
  $('#intro').remove(); $('#sweep').remove();
  if (golf) golf.state.intro = 1;
  document.body.classList.remove('is-locked');
  showTitle(true); lenis.start(); setupScroll();
  if (params.has('scroll') && golf) golf.state.scroll = +params.get('scroll');
}

/* ---------- scrollen ---------- */
let scrollReady = false;
function setupScroll() {
  if (scrollReady) return;
  scrollReady = true;

  // 1. de opening blijft even staan; camera schuift naar de boot,
  //    de golf breekt verder en de titel trekt weg
  const pinLen = small ? '+=70%' : '+=90%';
  ScrollTrigger.create({
    trigger: '#opening',
    start: 'top top',
    end: pinLen,
    pin: '#stage',
    pinSpacing: true,
    scrub: reduced ? false : 1,
    onUpdate: (self) => { if (golf && !reduced) golf.state.scroll = self.progress; },
  });
  if (!reduced) {
    gsap.timeline({ scrollTrigger: { trigger: '#opening', start: 'top top', end: pinLen, scrub: 1 } })
      .to('#title', { y: -40, opacity: 0, ease: 'power1.in' }, 0)
      .to('.hint', { opacity: 0, duration: 0.2 }, 0);
  }
  // scroll-aanwijzing alleen boven de opening
  ScrollTrigger.create({
    trigger: '#opening', start: 'top top', end: 'bottom 60%',
    onLeave: () => gsap.to('.hint', { opacity: 0, duration: 0.3 }),
    onEnterBack: () => gsap.to('.hint', { opacity: 1, duration: 0.3 }),
  });
  // render alleen als de opening in beeld is
  ScrollTrigger.create({
    trigger: '#opening',
    start: 'top bottom',
    end: 'bottom top',
    endTrigger: '#opening',
    onToggle: (self) => { golfVisible = self.isActive; },
  });

  // 2. tekstkaart: regels schuiven één voor één omhoog
  const split = SplitText.create('#quote', { type: 'lines', linesClass: 'line', mask: 'lines' });
  if (!reduced) {
    gsap.set(split.lines, { yPercent: 105 });
    gsap.set(['.card__num', '.card__kicker'], { opacity: 0, y: 12 });
    gsap.timeline({ scrollTrigger: { trigger: '.card', start: 'top 62%' } })
      .to('.card__num', { opacity: 0.8, y: 0, duration: 0.9, ease: 'power3.out' })
      .to('.card__kicker', { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out' }, '<0.12')
      .to(split.lines, { yPercent: 0, duration: 1.3, ease: 'expo.out', stagger: 0.11 }, '<0.15');
  }

  // 3. boog: komt als koepel omhoog en vlakt af tot een blauw vlak
  const fill = $('#archFill'), line = $('#archLine'), ball = $('#archBall');
  const arch = { q: reduced ? 1 : 0 };
  const drawArch = () => {
    const H = 400;
    const side = H * (1 - arch.q) * 0.96 + 2;
    const ry = Math.max(0.01, side);
    fill.setAttribute('d', `M0,${H + 2} L0,${side} A500,${ry} 0 0 1 1000,${side} L1000,${H + 2} Z`);
    const off = 16;
    line.setAttribute('d', `M-40,${side - off + 30} L0,${side - off} A500,${ry} 0 0 1 1000,${side - off} L1040,${side - off + 30}`);
    // bolletje op de top van de boog
    const svgH = fill.ownerSVGElement.getBoundingClientRect().height;
    ball.style.transform = `translateY(${-22 - (off / 400) * svgH * 0.5}px)`;
    line.style.opacity = String(0.55 * (1 - arch.q * 0.8));
  };
  drawArch();
  if (!reduced) {
    gsap.to(arch, {
      q: 1, ease: 'none', onUpdate: drawArch,
      scrollTrigger: { trigger: '#arch', start: 'top 95%', end: 'top 5%', scrub: 1 },
    });
    gsap.from('#archBall', {
      scale: 0, duration: 0.9, ease: 'back.out(2)',
      scrollTrigger: { trigger: '#arch', start: 'top 90%' },
    });
  }
  window.addEventListener('resize', drawArch);
  ScrollTrigger.refresh();
}

// Toegankelijk: Enter of spatie op de knop werkt al; Escape slaat over
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#intro')) $('#enter').click();
});
