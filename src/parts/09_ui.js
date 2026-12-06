// ================= NEON EDITION: settings, menu flow, loading hand-off =================
let settingsFrom = 'title';
function applySettings(save) {
  if (A.master) A.master.gain.value = A.muted ? 0 : PREF.vol;
  if (A.music) { A.music.gain.cancelScheduledValues(0); A.music.gain.value = musicLevel(); }
  if (PREF.quality === 'auto') { if (save) applyQuality(0); } else applyQuality(+PREF.quality);
  $('oSens').textContent = Number(PREF.sens).toFixed(2) + '×'; $('oVol').textContent = Math.round(PREF.vol * 100) + '%'; $('oMus').textContent = Math.round(PREF.music * 100) + '%';
  $('oQual').textContent = PREF.quality === 'auto' ? 'Auto · ' + ['High', 'Medium', 'Low', 'Lowest'][POST.quality] : ['High', 'Medium', 'Low'][+PREF.quality];
  $('sSens').value = PREF.sens; $('sVol').value = PREF.vol; $('sMus').value = PREF.music;
  document.querySelectorAll('#sQual button').forEach(b => b.classList.toggle('on', b.dataset.q === String(PREF.quality)));
  if (save) savePrefs();
}
function openSettings() { settingsFrom = state === 'paused' ? 'pause' : state === 'over' ? 'over' : 'title'; applySettings(false); showScreen('settings'); SFX.ui(); }
function closeSettings() { showScreen(settingsFrom); SFX.ui(); }
function quitToTitle() {
  state = 'title'; mouseDown = false; adsHeld = false; clearWorld(); SCOPE_EL.style.display = 'none'; spawnTitleDisplay(); refreshBest(); showScreen('title'); playTrack(0);
  if (A.music) { A.music.gain.cancelScheduledValues(0); A.music.gain.value = musicLevel(); }
  if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock();
}
$('sSens').addEventListener('input', e => { PREF.sens = +e.target.value; applySettings(true); });
$('sVol').addEventListener('input', e => { PREF.vol = +e.target.value; applySettings(true); });
$('sMus').addEventListener('input', e => { PREF.music = +e.target.value; applySettings(true); });
document.querySelectorAll('#sQual button').forEach(b => b.addEventListener('click', () => { PREF.quality = b.dataset.q === 'auto' ? 'auto' : +b.dataset.q; applySettings(true); SFX.ui(); }));
$('settingsBtn').addEventListener('click', openSettings); $('pSettingsBtn').addEventListener('click', openSettings); $('setBack').addEventListener('click', closeSettings);
$('quitBtn').addEventListener('click', () => { SFX.ui(); quitToTitle(); }); $('menuBtn').addEventListener('click', () => { SFX.ui(); quitToTitle(); });
addEventListener('keydown', e => { if (e.code === 'Escape' && $('settings').classList.contains('show')) closeSettings(); });
// first interaction on the title screen starts the title track (browsers require a gesture before audio)
addEventListener('pointerdown', () => { if (state === 'title') initAudio(); }, { once: true });
applySettings(false);
Object.assign(window.__game, { ready: true, PREF, applySettings, openSettings, closeSettings, quitToTitle, NM, PAL, shards: confetti, tracers, TRACKS, playTrack, musicLevel });
$('loadMsg').textContent = 'Ready';
requestAnimationFrame(() => requestAnimationFrame(() => $('loading').classList.add('done')));
