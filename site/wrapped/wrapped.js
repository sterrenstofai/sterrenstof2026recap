// Sterrenstof Wrapped 2026: een story om door te tikken, naar het voorbeeld
// van Spotify Wrapped. Tik rechts = verder, links = terug, vasthouden = pauze.
import './wrapped.css';
import gsap from 'gsap';
import ondertitels from './bericht-sterrenstof.json';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const slides = $$('.s');
const podium = $('#podium');
const STANDAARD = 6.5; // seconden per kaart
// ?export: elke kaart los opnemen als video voor Instagram (zonder bediening en overgangen)
const exportModus = new URLSearchParams(location.search).has('export');
if (exportModus) document.documentElement.classList.add('is-export');

/* ---------- voortgangsbalken ---------- */
const balken = $('#balken');
slides.slice(1).forEach(() => { const b = document.createElement('div'); b.className = 'balk'; b.appendChild(document.createElement('i')); balken.appendChild(b); });
const vullingen = $$('.balk i');
function zetBalken(idx, p) {
  vullingen.forEach((v, k) => { const n = k + 1; v.style.width = n < idx ? '100%' : n === idx ? `${p * 100}%` : '0%'; });
  balken.style.visibility = idx === 0 ? 'hidden' : 'visible';
}

/* ---------- muziek: officiële Spotify-embed ---------- */
let speler = null;
window.onSpotifyIframeApiReady = (api) => {
  api.createController($('#spotify'), { uri: 'spotify:track:7D5vAulNfrQV6xEwzgH0OF', width: '100%', height: 80 }, (c) => { speler = c; });
};
if (!exportModus) {
  const sp = document.createElement('script');
  sp.src = 'https://open.spotify.com/embed/iframe-api/v1';
  sp.async = true;
  document.body.appendChild(sp);
}

/* ---------- animaties per kaart ---------- */
const tellen = (el, duur = 1.8, vertraging = 0.2) => {
  const tot = parseFloat(el.dataset.tot), dec = +el.dataset.decimalen || 0, na = el.dataset.na || '';
  const o = { v: parseFloat(el.dataset.van) || 0 };
  const zet = () => { el.textContent = o.v.toFixed(dec).replace('.', ',') + na; };
  zet();
  return gsap.to(o, { v: tot, duration: duur, delay: vertraging, ease: 'power3.out', onUpdate: zet });
};
const letters = (el) => {
  if (!el.dataset.gesplitst) {
    el.innerHTML = el.textContent.split('').map((c) => (c === ' ' ? ' ' : `<span class="l" style="display:inline-block">${c}</span>`)).join('');
    el.dataset.gesplitst = '1';
  }
  return $$('.l', el);
};
const bgDrift = (s) => { const bg = $('.s__bg', s); if (bg) gsap.fromTo(bg, { scale: 1.25, rotation: -6 }, { scale: 1, rotation: 0, duration: 8, ease: 'power2.out' }); };
const basis = (s) => gsap.from($$('.s__label, .s__tekst, .s__klein', s), { opacity: 0, y: 14, duration: 0.9, ease: 'power3.out', stagger: 0.12, delay: 0.15 });

const anims = {
  werk(s) {
    const media = $('.werk__media', s), kader = $('.werk--kader', s);
    if (kader) {
      bgDrift(s);
      gsap.from(kader, { y: 80, rotation: (Math.random() < 0.5 ? -1 : 1) * 5, scale: 0.85, opacity: 0, duration: 1.1, ease: 'expo.out' });
    } else if (media.tagName === 'IMG') {
      gsap.fromTo(media, { scale: 1.07 }, { scale: 1, duration: 9, ease: 'power1.out' });
    } else {
      gsap.from(media, { scale: 1.12, duration: 1.4, ease: 'expo.out' });
    }
    gsap.from(letters($('.werk__naam', s)), { yPercent: 100, opacity: 0, duration: 0.8, ease: 'expo.out', stagger: 0.03, delay: 0.3 });
    gsap.from($$('.werk__onder .s__label, .werk__regel', s), { opacity: 0, y: 12, duration: 0.8, ease: 'power3.out', stagger: 0.1, delay: 0.5 });
    if (kader) gsap.from($('.werk__onder', s), { clipPath: 'inset(0 100% 0 0)', duration: 0.9, ease: 'power3.inOut', delay: 0.2 });
  },
  start(s) {
    bgDrift(s);
    gsap.from($$('.start__titel span', s), { yPercent: 110, opacity: 0, rotation: 6, duration: 1.1, ease: 'expo.out', stagger: 0.12 });
    gsap.from('#start', { scale: 0.6, opacity: 0, duration: 0.9, ease: 'back.out(2)', delay: 0.7 });
    basis(s);
  },
  woord(s) {
    bgDrift(s);
    // het woord komt als een golf: letters rijzen op en vallen terug
    gsap.from(letters($('.woord', s)), { yPercent: 120, scaleY: 1.6, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.05 });
    gsap.fromTo($('.woord', s), { scale: 1.4 }, { scale: 1, duration: 2.4, ease: 'expo.out' });
    basis(s);
  },
  cijfer(s) {
    bgDrift(s);
    gsap.from($$('.cirkel > span', s), { scale: 0, duration: 1.6, ease: 'expo.out', stagger: 0.15 });
    gsap.fromTo($('.cirkel__patroon', s), { rotation: -90 }, { rotation: 30, duration: 7, ease: 'power2.out' });
    tellen($('.cirkel__getal', s), 2, 0.4);
    basis(s);
  },
  groei(s) {
    // het water stijgt tot 49% van het scherm, terwijl het getal meetelt
    gsap.fromTo($('.groei__water', s), { height: '0%' }, { height: '49%', duration: 2.6, ease: 'power3.inOut', delay: 0.2 });
    gsap.to($('.groei__golf', s), { x: 30, duration: 1, ease: 'none', repeat: -1 });
    tellen($('.groei__getal', s), 2.6, 0.2);
    basis(s);
  },
  sterren(s) {
    bgDrift(s);
    const raster = $('.sterren__raster', s);
    raster.innerHTML = '';
    for (let i = 0; i < 32; i++) { const st = document.createElement('span'); st.className = 'ster'; raster.appendChild(st); }
    gsap.from($$('.ster', raster), { scale: 0, rotation: -180, duration: 0.7, ease: 'back.out(2.5)', stagger: { each: 0.055, from: 'random' }, delay: 0.3 });
    tellen($('.sterren__getal', s), 1.8, 0.3);
    basis(s);
  },
  quiz(s) {
    bgDrift(s);
    const knoppen = $$('.keuze', s);
    knoppen.forEach((k) => k.classList.remove('is-goed', 'is-fout'));
    $('.quiz__uitslag', s).textContent = '';
    gsap.from($('.quiz__vraag', s), { y: 30, opacity: 0, duration: 1, ease: 'expo.out' });
    gsap.from(knoppen, { scale: 0, duration: 0.7, ease: 'back.out(2.2)', stagger: 0.12, delay: 0.5 });
    basis(s);
  },
  bemanning(s) {
    bgDrift(s);
    const rij = $('.helmen', s);
    rij.innerHTML = '';
    for (let i = 0; i < 5; i++) {
      const d = document.createElement('div');
      d.className = 'helm';
      // helm met zwart vizier en rood embleem, zoals het stijlblad
      d.innerHTML = '<svg viewBox="0 0 60 70"><path d="M8 70 Q8 50 30 48 Q52 50 52 70Z" fill="#f1e6cb" stroke="#101b33" stroke-width="2"/><rect x="42" y="56" width="7" height="6" fill="#ec534d" stroke="#101b33" stroke-width="1"/><circle cx="30" cy="26" r="22" fill="#f1e6cb" stroke="#101b33" stroke-width="2.5"/><ellipse cx="32" cy="27" rx="15" ry="12" fill="#0b1222"/><path d="M24 20 Q29 16 35 18" stroke="#fbf6ea" stroke-width="2" fill="none" opacity=".7"/></svg>';
      rij.appendChild(d);
    }
    const helmen = $$('.helm', rij);
    gsap.from(helmen, { yPercent: 140, duration: 1, ease: 'back.out(1.6)', stagger: 0.12, delay: 0.3 });
    if (!reduced) gsap.to(helmen, { y: -8, duration: 0.9, ease: 'sine.inOut', yoyo: true, repeat: -1, stagger: 0.18, delay: 1.4 });
    gsap.from($('.groot', s), { y: 30, opacity: 0, duration: 1, ease: 'expo.out' });
    gsap.from($$('.namen li', s), { x: -40, opacity: 0, duration: 0.8, ease: 'expo.out', stagger: 0.12, delay: 0.4 });
    basis(s);
  },
  dump(s) {
    bgDrift(s);
    gsap.from($('.groot', s), { y: 30, opacity: 0, duration: 1, ease: 'expo.out' });
    const dump = $('.dump', s);
    const bronnen = $$('.dump__foto', dump).filter((f) => !f.dataset.kopie);
    // eerdere kopieën opruimen, dan een snelle regen: steeds een andere foto op een andere plek
    $$('.dump__foto[data-kopie]', dump).forEach((f) => f.remove());
    bronnen.forEach((f) => { f.style.visibility = 'hidden'; });
    const n = bronnen.length;
    for (let i = 0; i < n; i++) {
      const f = bronnen[i % bronnen.length].cloneNode();
      f.dataset.kopie = '1'; f.alt = ''; f.style.visibility = 'visible';
      dump.appendChild(f);
      const x = -50 + (Math.random() - 0.5) * 70, y = -50 + (Math.random() - 0.5) * 46, r = (Math.random() - 0.5) * 34;
      gsap.set(f, { xPercent: x, yPercent: y, rotation: r });
      gsap.from(f, { y: -window.innerHeight * 0.9, rotation: r + (i % 2 ? 40 : -40), scale: 1.15, duration: 0.55, ease: 'back.out(1.1)', delay: 0.4 + i * 0.6 });
    }
    basis(s);
  },
  genre(s) {
    gsap.from($$('.genre__ringen i', s), { scale: 0, opacity: 0, duration: 1.8, ease: 'expo.out', stagger: 0.12 });
    gsap.to($$('.genre__ringen i', s), { rotation: (i) => (i % 2 ? 40 : -40), duration: 7, ease: 'none' });
    gsap.from($$('.genre__woord span', s), { xPercent: (i) => (i ? 110 : -110), opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.15, delay: 0.2 });
    basis(s);
  },
  lijst(s) {
    gsap.from($('.groot', s), { y: 20, opacity: 0, duration: 1, ease: 'expo.out' });
    gsap.from($$('.lijst li', s), { x: 60, opacity: 0, duration: 0.8, ease: 'expo.out', stagger: 0.12, delay: 0.3 });
    gsap.from($$('.lijst__stip', s), { rotation: -90, scale: 0.4, duration: 0.8, ease: 'back.out(2)', stagger: 0.12, delay: 0.3 });
    basis(s);
  },
  wal(s) {
    bgDrift(s);
    gsap.from($$('.data li', s), { rotationX: -90, transformOrigin: '50% 0%', opacity: 0, duration: 0.9, ease: 'back.out(1.4)', stagger: 0.18, delay: 0.3 });
    basis(s);
  },
  nummer(s) {
    bgDrift(s);
    gsap.from($('.plaat', s), { scale: 0.3, rotation: -200, opacity: 0, duration: 1.4, ease: 'expo.out' });
    if (!reduced) gsap.to($('.plaat', s), { rotation: '+=360', duration: 6, ease: 'none', repeat: -1, delay: 1.4 });
    gsap.from(letters($('.nummer__titel', s)), { y: 40, opacity: 0, duration: 0.8, ease: 'expo.out', stagger: 0.04, delay: 0.4 });
    basis(s);
  },
  bericht(s) {
    bgDrift(s);
    gsap.from($('.briefje', s), { y: 60, rotation: -4, opacity: 0, duration: 1.2, ease: 'expo.out' });
  },
  samen(s) {
    bgDrift(s);
    gsap.from($('.deelkaart', s), { y: 80, scale: 0.9, rotation: 3, opacity: 0, duration: 1.2, ease: 'expo.out' });
    gsap.from($$('.deelkaart__raster div', s), { y: 20, opacity: 0, duration: 0.8, ease: 'expo.out', stagger: 0.1, delay: 0.5 });
    gsap.from($$('.einde > *', s), { y: 20, opacity: 0, duration: 0.8, ease: 'expo.out', stagger: 0.1, delay: 1.1 });
  },
};

/* ---------- het gesproken bericht van Sterrenstof ---------- */
const stem = $('#stem');
const ondertitel = $('#ondertitel');
let muziekWasAan = false, analyser = null, golfData = null, regelNu = -1;
function zetRegel(i) {
  if (i === regelNu) return;
  regelNu = i;
  const r = ondertitels[i] || [];
  ondertitel.innerHTML = r.map(([w]) => `<span class="wd">${w}</span>`).join(' ');
}
function volgStem() {
  const t = stem.currentTime;
  let i = ondertitels.findIndex((r, k) => t < (ondertitels[k + 1] ? ondertitels[k + 1][0][1] - 0.15 : 1e9));
  if (i < 0) i = ondertitels.length - 1;
  zetRegel(i);
  $$('.wd', ondertitel).forEach((el, k) => el.classList.toggle('is-gezegd', ondertitels[i][k][1] <= t + 0.05));
  // golfjes op de echte stem
  const staven = $$('.golfje i');
  if (analyser) {
    analyser.getByteFrequencyData(golfData);
    staven.forEach((st, k) => { const v = golfData[2 + k * 3] / 255; st.style.height = `${18 + v * 82}%`; });
  } else if (!stem.paused) {
    staven.forEach((st, k) => { st.style.height = `${25 + Math.abs(Math.sin(t * 9 + k)) * 60}%`; });
  }
}
function maakAnalyser() {
  if (analyser) return;
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const bron = ac.createMediaElementSource(stem);
    analyser = ac.createAnalyser(); analyser.fftSize = 128;
    golfData = new Uint8Array(analyser.frequencyBinCount);
    bron.connect(analyser); analyser.connect(ac.destination);
    if (ac.state === 'suspended') ac.resume();
  } catch (e) { analyser = null; }
}
function speelStem() {
  if (speler) { muziekWasAan = true; try { speler.pause(); } catch (e) {} }
  stem.currentTime = 0;
  regelNu = -1; zetRegel(0);
  if (exportModus) return; // bij exporteren zet de opname de tijd zelf
  const p = stem.play();
  if (p) p.then(() => { $('#geluidAan').hidden = true; }).catch(() => { $('#geluidAan').hidden = false; });
}
function stopStem() {
  if (!stem.paused) stem.pause();
  if (muziekWasAan && speler) { try { speler.resume(); } catch (e) {} }
  muziekWasAan = false;
}
$('#geluidAan').addEventListener('click', () => { maakAnalyser(); stem.play().then(() => { $('#geluidAan').hidden = true; }).catch(() => {}); });
// de kaart duurt zo lang als de opname
stem.addEventListener('loadedmetadata', () => { $('#stem').closest('.s').dataset.duur = String(Math.ceil(stem.duration + 1.5)); });

/* ---------- besturing ---------- */
let idx = -1, tijd = 0, gepauzeerd = false, bezig = false, ctx = null;
const duur = (s) => {
  const v = $('video', s);
  if (v && v.duration && isFinite(v.duration)) return Math.min(16, Math.max(STANDAARD, v.duration));
  const d = s.dataset.duur; return d === undefined ? STANDAARD : +d;
};
// video: laden als de kaart eraan komt, spelen als hij in beeld is
const laadVideo = (s) => { const v = s && $('video', s); if (v && !v.src) { v.src = v.dataset.src; v.preload = 'auto'; } return v; };
function speelVideo(s) {
  $$('video').forEach((v) => { if (!s.contains(v)) v.pause(); });
  const v = laadVideo(s);
  if (v) { v.currentTime = 0; if (!exportModus) v.play().catch(() => {}); }
  laadVideo(slides[slides.indexOf(s) + 1]); // alvast de volgende
}

function toon(n, punt) {
  if (n < 0 || n >= slides.length || bezig) return;
  const oud = slides[idx], nieuw = slides[n];
  if (ctx) ctx.kill(); // animaties van de vorige kaart stoppen
  if (gepauzeerd) pauze(false);
  idx = n; tijd = 0;
  nieuw.classList.add('is-actief');
  nieuw.style.zIndex = 5; if (oud) oud.style.zIndex = 4;
  // achtergrond rond het podium neemt het patroon van de kaart over
  const bg = $('.s__bg', nieuw);
  if (bg) $('#achter').style.backgroundImage = getComputedStyle(bg).backgroundImage;
  ctx = gsap.context(() => { if (!reduced && anims[nieuw.dataset.anim]) anims[nieuw.dataset.anim](nieuw); }, nieuw);
  if (oud && oud !== nieuw && !reduced && !exportModus) {
    // overgang: een cirkel opent vanaf de plek waar getikt is
    const r = podium.getBoundingClientRect();
    const x = punt ? ((punt.x - r.left) / r.width) * 100 : 80, y = punt ? ((punt.y - r.top) / r.height) * 100 : 50;
    bezig = true;
    gsap.fromTo(nieuw, { clipPath: `circle(0% at ${x}% ${y}%)` }, {
      clipPath: `circle(150% at ${x}% ${y}%)`, duration: 0.75, ease: 'power3.inOut',
      onComplete: () => { oud.classList.remove('is-actief'); nieuw.style.clipPath = ''; bezig = false; },
    });
  } else if (oud && oud !== nieuw) oud.classList.remove('is-actief');
  nieuw.setAttribute('aria-hidden', 'false');
  slides.forEach((s) => { if (s !== nieuw) s.setAttribute('aria-hidden', 'true'); });
  zetBalken(idx, 0);
  speelVideo(nieuw);
  if (nieuw.contains(stem)) speelStem(); else stopStem();
}

function volgende(punt) { if (idx < slides.length - 1) toon(idx + 1, punt); }
function vorige(punt) { if (idx > 1) toon(idx - 1, punt); }

function pauze(aan) {
  gepauzeerd = aan;
  $('#pauze').classList.toggle('is-gepauzeerd', aan);
  $('#pauze').setAttribute('aria-label', aan ? 'Afspelen' : 'Pauzeren');
  if (aan) gsap.globalTimeline.pause(); else gsap.globalTimeline.resume();
  const v = slides[idx] && $('video', slides[idx]);
  if (v) { if (aan) v.pause(); else v.play().catch(() => {}); }
  if (slides[idx] && slides[idx].contains(stem)) { if (aan) stem.pause(); else stem.play().catch(() => {}); }
  else if (speler) { if (aan) speler.pause(); else speler.resume(); }
}

// klok: de balk loopt vol, dan door naar de volgende kaart
let vorigeT = performance.now();
function klok(t) {
  if (slides[idx] && slides[idx].contains(stem)) volgStem();
  const dt = Math.min(0.1, (t - vorigeT) / 1000);
  vorigeT = t;
  const s = slides[idx], d = s ? duur(s) : 0;
  if (s && d > 0 && !gepauzeerd && !bezig && !exportModus) {
    tijd += dt;
    zetBalken(idx, Math.min(1, tijd / d));
    if (tijd >= d) volgende();
  } else if (s && d === 0) zetBalken(idx, idx === slides.length - 1 ? 1 : 0);
  requestAnimationFrame(klok);
}

// tikken: rechts verder, links terug; vasthouden pauzeert
let neer = 0, vastTimer = null, vastgehouden = false;
const negeer = (e) => e.target.closest('button, a, .muziek, .keuze');
podium.addEventListener('pointerdown', (e) => {
  if (negeer(e) || idx === 0) return;
  neer = performance.now(); vastgehouden = false;
  vastTimer = setTimeout(() => { vastgehouden = true; pauze(true); }, 260);
});
podium.addEventListener('pointerup', (e) => {
  clearTimeout(vastTimer);
  if (negeer(e) || idx === 0) return;
  if (vastgehouden) { pauze(false); return; }
  const r = podium.getBoundingClientRect();
  const punt = { x: e.clientX, y: e.clientY };
  if (e.clientX - r.left < r.width * 0.3) vorige(punt); else volgende(punt);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') volgende();
  else if (e.key === 'ArrowLeft') vorige();
  else if (e.key === ' ' && idx > 0) { e.preventDefault(); pauze(!gepauzeerd); }
});
$('#pauze').addEventListener('click', () => pauze(!gepauzeerd));

// start: muziek aan en de eerste kaart
$('#start').addEventListener('click', (e) => {
  if (speler) { try { speler.play(); } catch (err) { /* de speler blijft zichtbaar om zelf te starten */ } }
  // iOS: geluid mag alleen na een tik, dus de stem hier alvast stil 'aanzetten'
  stem.preload = 'auto'; stem.muted = true; stem.play().then(() => { stem.pause(); stem.muted = false; stem.currentTime = 0; }).catch(() => { stem.muted = false; });
  maakAnalyser();
  toon(1, { x: e.clientX, y: e.clientY });
});

// quiz: de kaart wacht op een antwoord
$$('.keuze').forEach((k) => k.addEventListener('click', () => {
  const s = k.closest('.s');
  const goed = k.dataset.goed === 'ja';
  $$('.keuze', s).forEach((b) => b.classList.add(b.dataset.goed === 'ja' ? 'is-goed' : 'is-fout'));
  $('.quiz__uitslag', s).textContent = goed ? 'Goed! Vijf astronauten, één boot.' : 'Bijna. Het zijn er vijf.';
  gsap.fromTo($('.keuze.is-goed', s), { scale: 1.3 }, { scale: 1, duration: 0.8, ease: 'elastic.out(1, 0.4)' });
  tijd = Math.max(tijd, duur(s) - 2.2);
}));

// delen en opnieuw
$('#deel').addEventListener('click', async () => {
  const url = location.origin + '/wrapped/';
  const data = { title: 'Sterrenstof Wrapped 2026', text: 'Het jaar van Sterrenstof: een golf van verandering en vernieuwing.', url };
  try {
    if (navigator.share) await navigator.share(data);
    else { await navigator.clipboard.writeText(url); $('#deel').textContent = 'Link gekopieerd'; }
  } catch (err) { /* afgebroken */ }
});
$('#opnieuw').addEventListener('click', () => toon(1));

toon(0);
requestAnimationFrame(klok);
if (exportModus) window.wrappedExport = { toon, slides, duur };

