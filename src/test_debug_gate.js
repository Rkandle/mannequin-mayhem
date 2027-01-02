// Verifies that the debug hooks are gated behind ?debug:
//   - without ?debug the live game runs normally but window.__game is undefined
//   - with ?debug the hooks are exposed
const { chromium } = require('playwright-core');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const FILE = 'file://' + path.join(ROOT, process.argv[2] || 'index.html');
let pass = 0,
  fail = 0;
const ok = (c, m) => {
  console.log((c ? 'PASS ' : 'FAIL ') + m);
  c ? pass++ : fail++;
};
(async () => {
  const b = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    args: [
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
  // waits for a page condition and records a FAIL (instead of aborting the suite) if it never holds
  const waitFor = (p, fn, timeout = 10000) =>
    p.waitForFunction(fn, null, { timeout }).then(
      () => true,
      () => false,
    );
  const open = async (query) => {
    const p = await b.newPage({ viewport: { width: 960, height: 540 } });
    // count the page's own requestAnimationFrame calls, so the render-loop check measures the game loop, not a test-side rAF
    await p.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window);
      window.__testRaf = 0;
      window.requestAnimationFrame = (cb) => {
        window.__testRaf++;
        return raf(cb);
      };
    });
    const errs = [];
    p.on('console', (m) => {
      if (m.type() === 'error') errs.push(m.text());
    });
    p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
    await p.goto(FILE + query, { timeout: 120000 });
    await p.waitForFunction(
      () => document.getElementById('loading').classList.contains('done'),
      null,
      {
        timeout: 120000,
      },
    );
    return { p, errs };
  };

  // ---- 1. no query string: the game runs, the internals are not exposed ----
  for (const query of ['', '?nodebug', '?debugger=1']) {
    const { p, errs } = await open(query);
    const hidden = await p.evaluate(() => ({
      game: typeof window.__game,
      inWindow: '__game' in window,
    }));
    ok(
      hidden.game === 'undefined' && !hidden.inWindow,
      'index.html' + query + ': window.__game is undefined (' + hidden.game + ')',
    );
    if (query === '') {
      const items = await p.evaluate(() =>
        [...document.querySelectorAll('#mItems .mi')]
          .filter((e) => !e.hidden && e.style.display !== 'none')
          .map((e) => e.textContent.trim()),
      );
      ok(
        items[0] === 'Start Game' &&
          items[1] === 'Controls' &&
          items[2] === 'Settings' &&
          items.includes('Daily Challenge'),
        'main menu renders: ' + items.join(' / '),
      );
      await p.keyboard.press('Enter');
      ok(
        await waitFor(p, () => document.getElementById('title').classList.contains('ready')),
        'menu unlocks on a key press',
      );
      await p.click('#ctrlBtn');
      ok(
        await waitFor(p, () => document.getElementById('controls').classList.contains('show')),
        'Controls screen opens',
      );
      await p.keyboard.press('Escape');
      ok(
        await waitFor(
          p,
          () =>
            document.getElementById('title').classList.contains('show') &&
            !document.getElementById('controls').classList.contains('show'),
        ),
        'Esc returns from Controls to the menu',
      );
      await p.waitForTimeout(400);
      await p.click('#playBtn');
      const started = await waitFor(
        p,
        () => document.getElementById('intro').classList.contains('on'),
        15000,
      );
      ok(started, 'Start Game launches the intro cinematic without window.__game');
      await p.waitForTimeout(1500);
      // the game's own loop must keep requesting frames (no test-side rAF is involved)
      const r0 = await p.evaluate(() => window.__testRaf);
      // the loop must keep scheduling new frames: wait (generously, software-GL CI frames can take several
      // seconds each) until 3 more frames were requested; a stopped loop never gets there and fails
      const t0 = Date.now();
      let frames = 0;
      while (Date.now() - t0 < 90000) {
        frames = (await p.evaluate(() => window.__testRaf)) - r0;
        if (frames >= 3) break;
        await p.waitForTimeout(250);
      }
      ok(
        frames >= 3,
        'the game render loop keeps running (' +
          frames +
          ' frames in ' +
          ((Date.now() - t0) / 1000).toFixed(1) +
          ' s)',
      );
    }
    ok(
      errs.length === 0,
      'index.html' + query + ': no console errors ' + JSON.stringify(errs.slice(0, 3)),
    );
    await p.close();
  }

  // ---- 2. ?debug: the hooks are exposed ----
  for (const query of ['?debug', '?foo=1&debug']) {
    const { p, errs } = await open(query);
    await p.waitForFunction(() => window.__game && window.__game.ready, null, { timeout: 120000 });
    const dbg = await p.evaluate(() => ({
      game: typeof window.__game,
      step: typeof window.__game.step,
      state: window.__game.state,
    }));
    ok(
      dbg.game === 'object' && dbg.step === 'function',
      'index.html' + query + ': window.__game is exposed (state ' + dbg.state + ')',
    );
    ok(
      errs.length === 0,
      'index.html' + query + ': no console errors ' + JSON.stringify(errs.slice(0, 3)),
    );
    await p.close();
  }

  console.log('RESULT ' + pass + ' passed, ' + fail + ' failed');
  await b.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
