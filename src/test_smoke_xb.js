// Short cross-browser smoke: load, start, fire, pause. Run: node src/test_smoke_xb.js [firefox|webkit|chrome]
const path = require('path');
const pw = require('playwright-core');
const ROOT = path.resolve(__dirname, '..');
const which = (process.argv[2] || 'firefox').toLowerCase();
let pass = 0,
  fail = 0;
const ok = (c, m) => {
  console.log((c ? 'PASS ' : 'FAIL ') + m);
  c ? pass++ : fail++;
};
(async () => {
  const launcher = which === 'webkit' ? pw.webkit : which === 'chrome' ? pw.chromium : pw.firefox;
  const opts =
    which === 'chrome'
      ? {
          executablePath: '/usr/bin/google-chrome',
          args: [
            '--use-angle=swiftshader',
            '--enable-unsafe-swiftshader',
            '--ignore-gpu-blocklist',
          ],
        }
      : { headless: true };
  const b = await launcher.launch(opts);
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + path.join(ROOT, 'index.html') + '?debug', { timeout: 120000 });
  await p.waitForFunction(() => window.__game && __game.ready, null, { timeout: 120000 });
  ok(
    await p.evaluate(() => document.querySelector('.beta-badge') && __game.state === 'title'),
    which + ': game loads to the BETA title',
  );
  await p.evaluate(() => {
    __game.manual = true;
    __game.PREF.skipIntro = true;
    __game.startGame(true);
    __game.G.startDelay = 1e9;
  });
  ok(await p.evaluate(() => __game.state === 'playing'), which + ': start play');
  const fired = await p.evaluate(() => {
    const g = __game;
    const mag0 = g.WDEF[0].st.mag;
    g.fire();
    return g.WDEF[0].st.mag === mag0 - 1;
  });
  ok(fired, which + ': fire consumes a round');
  await p.evaluate(() => __game.pauseGame());
  ok(await p.evaluate(() => __game.state === 'paused'), which + ': pause');
  ok(errs.length === 0, which + ': no page errors ' + JSON.stringify(errs.slice(0, 3)));
  console.log('RESULT ' + pass + ' passed, ' + fail + ' failed');
  await b.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
