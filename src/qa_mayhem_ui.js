// Capture Mayhem HUD and results labels (steady glow, no pulse).
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const OUT = process.argv[2] || '/opt/cursor/artifacts/qa/mayhem-ui';
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto('file:///workspace/index.html?debug', { timeout: 180000 });
  await p.waitForFunction(() => window.__game && __game.ready, null, { timeout: 180000 });
  await p.evaluate(() => {
    __game.saveDiff('mayhem');
    __game.applySettings(true);
    __game.manual = true;
    __game.startGame(true);
    __game.G.startDelay = 1e9;
    for (let i = 0; i < 8; i++) __game.step(1 / 60, true);
    __game.doRender();
  });
  await p.screenshot({ path: path.join(OUT, 'mayhem_hud.png') });
  const hud = await p.evaluate(() => {
    const el = document.getElementById('diffHud');
    const cs = getComputedStyle(el);
    return { text: el.textContent, anim: cs.animationName, shadow: cs.textShadow, color: cs.color };
  });
  await p.evaluate(() => {
    __game.G.score = 1200;
    __game.gameOver();
  });
  await p.screenshot({ path: path.join(OUT, 'mayhem_results.png') });
  const over = await p.evaluate(() => {
    const tile = document.querySelector('#overStats .st.mayhem b');
    return {
      text: document.getElementById('overStats').textContent,
      anim: tile ? getComputedStyle(tile).animationName : null,
      color: tile ? getComputedStyle(tile).color : null,
    };
  });
  const out = { hud, over };
  fs.writeFileSync(path.join(OUT, 'ui.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
