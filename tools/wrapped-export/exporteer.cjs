// Neemt elke Wrapped-kaart beeld voor beeld op (1080x1920, 30 fps) met een nagemaakte klok,
// zodat de animaties vloeiend zijn ongeacht hoe snel de browser hier is.
// Gebruik: node exporteer.cjs [uitmap] [kaartnummers, bv. 1,7]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const UIT = process.argv[2] || path.join(__dirname, 'export');
const ALLEEN = process.argv[3] ? process.argv[3].split(',').map(Number) : null;
const FPS = 30;
const staven = JSON.parse(fs.readFileSync(path.join(__dirname, 'staven.json')));
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  const fouten = []; p.on('pageerror', (e) => fouten.push(e.message));
  await p.clock.install({ time: 0 });
  // klok stilzetten: anders loopt de echte tijd mee terwijl een screenshot wordt gemaakt
  await p.clock.pauseAt(1000);
  await p.goto('http://localhost:4173/wrapped/?export', { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  const kaarten = await p.evaluate(() => wrappedExport.slides.map((s) => s.getAttribute('aria-label')));
  fs.mkdirSync(UIT, { recursive: true });

  for (let i = 0; i < kaarten.length; i++) {
    if (ALLEEN && !ALLEEN.includes(i)) continue;
    const naam = `${String(i + 1).padStart(2, '0')}-${slug(kaarten[i])}`;
    const map = path.join(UIT, naam); fs.rmSync(map, { recursive: true, force: true }); fs.mkdirSync(map);
    // kaart tonen; video laden en wachten tot hij kan spelen
    const info = await p.evaluate(async (i) => {
      const s = wrappedExport.slides[i];
      wrappedExport.toon(i);
      const v = s.querySelector('video');
      if (v) {
        await v.play().catch(() => {});
        v.pause();
      }
      await Promise.all([...s.querySelectorAll('img')].map((im) => im.decode().catch(() => {})));
      return { anim: s.dataset.anim, video: v ? v.duration : 0, duur: s.dataset.duur };
    }, i);
    let d;
    if (info.anim === 'start') d = 5;
    else if (info.anim === 'samen') d = 7;
    else if (info.anim === 'quiz') d = 10;
    else if (info.anim === 'bericht') d = 21;
    else if (info.video) d = Math.min(16, Math.max(6.5, info.video));
    else d = info.duur !== undefined ? +info.duur : 6.5;
    const n = Math.round(d * FPS);
    const t0 = Date.now();
    for (let f = 0; f < n; f++) {
      const t = f / FPS;
      if (f > 0) await p.clock.runFor(1000 / FPS);
      if (info.anim === 'quiz' && f === 6 * FPS) await p.evaluate((i) => wrappedExport.slides[i].querySelector('.keuze[data-goed="ja"]').click(), i);
      await p.evaluate(async ({ i, t, video, stem, staaf }) => {
        const s = wrappedExport.slides[i];
        if (video) {
          const v = s.querySelector('video');
          const doel = t % video;
          if (Math.abs(v.currentTime - doel) > 0.001) { v.currentTime = doel; await new Promise((r) => v.addEventListener('seeked', r, { once: true })); }
        }
        if (stem) {
          const a = document.getElementById('stem'); a.pause(); a.currentTime = Math.min(t, a.duration || t);
          s.querySelectorAll('.wd').forEach((el) => { el.style.transition = 'none'; });
          s.querySelectorAll('.golfje i').forEach((st, k) => { st.style.height = `${18 + (staaf ? staaf[k] : 0) * 82}%`; });
        }
      }, { i, t, video: info.video, stem: info.anim === 'bericht', staaf: info.anim === 'bericht' ? staven[f] : null });
      // ondertitels volgen de stem: klok één stapje laten lopen zodat volgStem de nieuwe tijd leest
      if (info.anim === 'bericht') await p.clock.runFor(1);
      await p.screenshot({ path: path.join(map, `${String(f).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
    }
    console.log(naam, n, 'beeldjes', ((Date.now() - t0) / 1000).toFixed(0) + 's');
  }
  console.log(fouten.join('\n') || 'geen fouten');
  await b.close();
})();
