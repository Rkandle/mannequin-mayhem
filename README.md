# Mannequin Mayhem: Neon Edition

[![Tests](https://github.com/Rkandle/mannequin-mayhem/actions/workflows/test.yml/badge.svg)](https://github.com/Rkandle/mannequin-mayhem/actions/workflows/test.yml)

A browser FPS set in a 1980s neon mall, where the display mannequins have powered up after closing time.

**[Play free in your browser](https://rkandle.github.io/mannequin-mayhem/)**: one offline HTML file, no install.

**[Play free on itch.io](https://rkandle.itch.io/mannequin-mayhem-neon-edition)**

I designed and directed this game with Grok Bot and led an audit of its AI-generated test suite, replacing always-passing checks with assertions that verified actual gameplay behavior.

[![Mannequin Mayhem: Neon Edition cover art](media/cover.jpg)](https://rkandle.github.io/mannequin-mayhem/)

[![Gameplay: a mannequin shatters into neon shards in the 1980s neon mall](media/gameplay.gif)](https://rkandle.github.io/mannequin-mayhem/)

## Trailer

[![Mannequin Mayhem: Neon Edition | Game Trailer](media/trailer-thumbnail.jpg)](https://rkandle.github.io/mannequin-mayhem/media/trailer.mp4)

**[Watch the 30-second trailer](https://rkandle.github.io/mannequin-mayhem/media/trailer.mp4)**

## Project Overview

An independent project exploring the capabilities of generative AI in software development, interactive entertainment and rapid product prototyping.

I directed the project from initial concept through final polish, using Grok Bot as an AI development collaborator. The project combines cinematic environmental design, creative direction, game mechanics, procedural content generation and automated software testing, together with custom 3D assets modeled in Blender and custom soundtrack loops produced in Soundbox.

## AI-Assisted Development Methodology

The project explores a human-directed, AI-assisted approach to software development, using Grok Bot as a development collaborator throughout the product lifecycle from initial concept through final polish.

The development methodology encompasses:

- **Concept Development:** Establishing the creative vision, visual aesthetic, game mechanics and overall user experience.
- **Requirements Definition:** Translating creative objectives into functional and technical specifications.
- **Iterative Development:** Breaking complex development objectives into manageable tasks and refining AI-generated implementations through iterative feedback.
- **Visual and Functional Evaluation:** Assessing environmental design, spatial coherence, animation, gameplay mechanics, audio integration and overall user experience.
- **Problem-Solving and Debugging:** Identifying technical and functional issues, directing corrective iterations and evaluating proposed solutions.
- **Testing and Validation:** Incorporating automated testing to evaluate gameplay functionality, navigation, collision detection and runtime stability.
- **Product Refinement:** Balancing creative ambition, technical feasibility, performance and usability to deliver a complete, playable browser-based product.

The project demonstrates how human creative direction, critical evaluation and structured problem-solving can be combined with generative AI to develop a functional software product.

## Technical Highlights

- **Multi-floor pathfinding:** One shared 8-connected A* serves every mannequin, running over lazily built, cached per-floor nav grids (2 m cells, one grid per floor). Its open set is a binary min-heap packed into two typed arrays (`NavHeap`), and per-search scratch buffers are reused rather than reallocated. A mannequin on a different floor than the player walks to the nearest escalator or staircase that leads toward them, takes it, and re-plans on arrival.
- **Procedural and custom assets:** Sound effects, the mall PA announcer and the Title screen and Level 1 score are synthesized at runtime with the Web Audio API (oscillators, noise, filters, convolver reverb), and textures are drawn to canvas in code. Custom assets are embedded directly in the HTML: Blender meshes as compact quantized base64 geometry and Soundbox soundtrack loops as base64 MP3. The game loads no external image or audio files.
- **Blender 3D models:** The six first-person neon weapons and the arms were modeled in Blender, exported as compact quantized meshes in [`src/parts/05b_blender_meshes.js`](src/parts/05b_blender_meshes.js), and given procedural PBR-style detail maps, circuit traces, status LEDs and animated neon accents (pulsing, scrolling, firing and reload). The mall palm trees were modeled and exported headless from Blender 5.3.1 ([`src/parts/02c_blender_palms.js`](src/parts/02c_blender_palms.js)): five curved, ringed bark trunk variants with crownshafts and shared crowns of 22 arching pinnate fronds with feathered leaflets in four tiers, placed with per-tree rotation, scale and tint variation and two-sided upward leaflet lighting, with planter footprints and collision unchanged. The atrium fountain (with animated cascading water jets), the Starlight Carousel, the display sports car and the mall furniture (benches, trash cans, map kiosks, food court tray stations, tables and chairs, palm planters and rope stanchions) were also modeled headless in Blender 5.3.1 ([`src/parts/02e_blender_fountain.js`](src/parts/02e_blender_fountain.js), [`src/parts/02d_blender_props.js`](src/parts/02d_blender_props.js), [`src/parts/02f_blender_furniture.js`](src/parts/02f_blender_furniture.js)).
- **Soundbox soundtrack:** Levels 2 to 5 and the Colossus boss fight play pitch-black darkwave loops made in Soundbox (ACE-Step 1.5 Turbo), each cut on a bar boundary with an equal-power crossfade at the seam. The Title screen and Level 1 keep the original procedural score, remixed into a darker, deeper procedural EDM production, with the seamless title-to-Level-1 transition intact. All of this lives in [`src/parts/04c_audio_upgrade.js`](src/parts/04c_audio_upgrade.js), a drop-in layer on top of the original audio engine that also upgrades the weapon sound effects, reverb and mastering; `src/parts/04_audio.js` itself is unchanged. Music crossfades between states and follows the music volume, mute, pause, resume and PA ducking.
- **Three-phase boss fight:** The Colossus is a 4.8 m, 4,875 HP boss driven by a data table that switches phase at 100%, 66% and 33% health. You enter the fight with the health and ammo you carried out of level 5 (no free refill), and a boss retry restores that same entry state.
  - Each phase exposes different glowing weak points: knees, then shoulders and elbows, then head and chest core. Weak points take direct damage and crack and shatter into neon shards; the armoured body takes much less.
  - Every attack is telegraphed with a wind-up pose, a floor warning and an on-screen call-out (1.2 to 1.75 s depending on phase and attack): ground-slam shockwaves you jump, thrown sweep blades, and mannequin summons in phases 2 and 3.
  - Reinforcement waves of 2, 3 and 4 mannequins arrive at 75%, 50% and 25% health, with at most six minions alive and a slow trickle below 25%.
  - **Colossus PA voice:** The Colossus speaks over the mall PA in the same synthesized intercom voice as the mall announcer ([`src/parts/08d_pa.js`](src/parts/08d_pa.js)): an intro reveal, Phase 2 and Phase 3 lines, mid-fight taunts every 18 to 28 s, and a final line in the death cinematic. Its pitch drops and its delivery turns more unhinged as the fight escalates. The Colossus's neon seams and visor pulse with its syllables. It never overlaps the mall announcements and stops cleanly on pause, retry, quit or game over.
  - **Death cinematic:** The ending camera finds a clear view of wherever the Colossus actually fell and detonates it there.
- **Adaptive performance:** In Auto quality (the default), the game checks every 4 s and steps down one of four levels whenever its smoothed frame time is above 1/22 s (about 22 fps). It only ever steps down during a session. High renders at a pixel ratio capped at 1.5 with bloom and post-processing; Medium caps the pixel ratio at 1; Low turns bloom and post-processing off; Lowest also drops the pixel ratio to 0.8 and disables shadow maps. Settings also offer fixed High, Medium and Low.
- **Fair aiming:** Every shot (and every Scatter Laser pellet) is a raycast against invisible, simplified hit volumes: a body box, a legs box and a head sphere per mannequin. These are larger than the visible mesh; the head sphere has a 0.25 m radius against a visible head of roughly 0.12 m. Spread is lowest when aimed and standing still, and widens with firing, movement and jumping. The Ion Sidearm loses damage with distance, to a floor of 15%. The Scatter Laser deals 4x the Photon Rifle's damage at close range (120 body, about 252 headshot, for a full blast), keeps full damage out to 6 m, tapers smoothly to 28 m and holds a 20% floor beyond that.
- **Tested:** 493 automated tests (225 in `test2`, 51 in `test15`, 201 in `test17`, 16 in `test_debug_gate`) run in headless Chrome through Node.js and Playwright. They cover, for example, mannequins routing between floors, walking every escalator and staircase, the boss's weak points and pathing, a scripted bot beating the Colossus without god mode, and `window.__game` staying hidden unless the page is opened with `?debug`. [![Tests](https://github.com/Rkandle/mannequin-mayhem/actions/workflows/test.yml/badge.svg)](https://github.com/Rkandle/mannequin-mayhem/actions)
- **Code tour:**
  - [`src/parts/06_enemies.js`](src/parts/06_enemies.js): mannequin rigs and hit volumes, the nav grids, `NavHeap` and the shared A*, and multi-floor routing and chase behaviour.
  - [`src/parts/06b_boss.js`](src/parts/06b_boss.js): the Colossus, with its phase table, weak points, telegraphed attacks, reinforcement waves, body-sized nav grid and intro cinematic.
  - [`src/parts/08_game.js`](src/parts/08_game.js): firing and spread, wave spawning, the main loop and the adaptive quality levels.
  - [`src/parts/05b_blender_meshes.js`](src/parts/05b_blender_meshes.js) and [`src/parts/02c_blender_palms.js`](src/parts/02c_blender_palms.js): the embedded Blender weapon, glove and palm tree meshes.
  - [`src/parts/02e_blender_fountain.js`](src/parts/02e_blender_fountain.js), [`src/parts/02d_blender_props.js`](src/parts/02d_blender_props.js) and [`src/parts/02f_blender_furniture.js`](src/parts/02f_blender_furniture.js): the Blender atrium fountain and its animated water jets, the Starlight Carousel and display sports car, and the mall furniture.
  - [`src/parts/04c_audio_upgrade.js`](src/parts/04c_audio_upgrade.js): the upgraded weapon sound effects and the Soundbox darkwave soundtrack layer.
  - [`src/parts/08d_pa.js`](src/parts/08d_pa.js): the mall PA announcer and the Colossus PA voice.

## Technical Architecture

- **Frontend:** HTML5, CSS and JavaScript
- **3D Rendering:** Three.js and WebGL
- **3D Modeling:** Blender (Blender 5.3.1 for the mall palm trees, landmarks and furniture)
- **Music Production:** Soundbox (custom darkwave loops) and procedural Web Audio
- **Build System:** Python
- **Deployment:** GitHub Pages and standalone HTML

## Testing and Validation

The automated test suite covers gameplay mechanics, spatial navigation, collision detection, environmental consistency, level progression, boss behavior and runtime stability.

**Validation Result: 493 automated tests passed in headless Chrome.**

Continuous integration installs the pinned dependencies with `npm ci` from the committed `package-lock.json` and verifies that rebuilding the source with `npm run build` reproduces the committed `index.html` byte for byte.

## Evaluation Integrity & Quality Assurance

Following initial development, I directed a [comprehensive integrity audit](https://github.com/Rkandle/mannequin-mayhem/commit/c6fcfe0d982682dded7f482d5d127483b2416edd) of the AI-generated automated test suite to identify false-positive results, vacuous assertions, insufficient validation criteria and suppressed failures.

The audit strengthened acceptance criteria, eliminated always-passing assertions, improved failure propagation and refined performance measurement across execution environments.

The resulting suite comprises 493 automated tests, with continuous integration through GitHub Actions.

This process demonstrates the importance of independently evaluating not only AI-generated outputs, but also the reliability of the mechanisms used to assess them.

## Features

- Three-story 1980s neon mall, about 25,000 m² on the ground floor
- Six neon energy weapons modeled in Blender, with tactical-glove arms
- Scatter Laser deals 4x Photon Rifle damage up close, with distance falloff
- Ion Sidearm QuickDraw: the sidearm is drawn twice as fast as every other weapon (0.18 s instead of 0.36 s)
- Mannequins shatter into neon shards (no gore)
- A* pathfinding
- A giant mannequin final boss with three phases
- Darkwave soundtrack: custom Soundbox loops for levels 2 to 5 and the boss fight, plus a darker, deeper procedural EDM mix on the Title screen and Level 1
- Upgraded studio-mastered Web Audio weapon sound effects, and a mall PA announcer
- Lush Blender mall palm trees with curved ringed trunks and layered frond crowns
- Blender mall landmarks and furniture: animated fountain, Starlight Carousel, display sports car, benches, kiosks and food court seating
- The Colossus speaks over the mall PA during the boss fight
- All textures generated in code
- Ships as a single offline HTML file

![The Colossus, the giant mannequin final boss](media/boss.jpg)

## Controls

| Input | Action |
| --- | --- |
| <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> | Move |
| Mouse | Look around |
| Left click | Fire |
| Right click | Aim / scope |
| <kbd>Shift</kbd> | Sprint |
| <kbd>Space</kbd> | Jump |
| <kbd>R</kbd> | Reload |
| <kbd>1</kbd>–<kbd>6</kbd> · <kbd>Q</kbd> · Mouse wheel | Switch weapon |
| <kbd>Esc</kbd> / <kbd>P</kbd> | Pause |
| <kbd>M</kbd> | Mute |

Weapons: 1 Photon Rifle, 2 Arc Cannon, 3 Scatter Laser, 4 Ion Sidearm, 5 Lancer Beam Rifle, 6 Plasma Mortar.

## Build and test

```bash
npm install
python3 src/build.py    # rebuilds index.html from src/parts
npm test                # needs Google Chrome at /usr/bin/google-chrome
```

Game source lives in `src/parts/`. The build script concatenates those parts, embeds [Three.js](https://threejs.org/) r160, and writes `index.html`.

## Changelog

### Blender mall architecture, furniture, lighting and gameplay polish

- **Blender mall landmarks:** Replaced the procedural atrium fountain, Starlight Carousel, and roped-off atrium display sports car with detailed Blender 5.3.1 models, including animated cascading fountain water jets, neon trim, and DoubleSide carousel canopy undersides.
- **Blender mall furniture and props:** Replaced procedural benches, trash cans, map kiosks, food court tray stations, food court tables and chairs, palm planters, and rope stanchions with Blender models. Added recessed bark mulch beds inside wide concrete seating rims on all palm planters and fixed planter rim z-fighting.
- **Mall layout and lighting polish:** Made ceiling fluorescent fixtures stay steadily lit during gameplay, aligned fountain, balcony, escalator, and concourse benches, cleared the food court table overlap, removed bare concrete low-cover blocks and scattered floor paper flyers, and fixed pillar/balcony seam gaps and flickering store signs.
- **Audio and HUD polish:** Restored the original synth weapon SFX, synced the intro boom to the Colossus reveal, and removed the on-screen Colossus PA subtitle bar while keeping the PA voice and visor pulse intact.
- **Combat fix:** Fixed sprint-to-fire muzzle alignment so firing out of a sprint always raises and levels the weapon before spawning the shot.
- **Intro, bench, and Colossus fixes:** Flipped the ground-floor bench facing the escalator ramp under AEROBICS PLUS, made the intro sequence fly smoothly through a solid mall kiosk, and fixed the Colossus laser sweep so floor warning panels always clear cleanly.

### Blender models, Soundbox soundtrack and Colossus PA voice

- **Blender 3D models:** Six Blender neon weapons with cyberpunk detailing, muscular Blender arms and tactical gloves, and new Blender 5.3.1 mall palm trees with curved ringed bark trunks, crownshafts and layered pinnate crowns of 22 arching fronds.
- **Soundbox soundtrack:** Custom darkwave loops made in Soundbox for levels 2 to 5 and the boss fight, with 2 s crossfades between states. The Title screen and Level 1 keep the procedural score, now a darker, deeper procedural EDM mix, with the original title-to-Level-1 transition.
- **Weapon sound effects:** Studio-mastered synth weapon sounds with upgraded reverb and mastering.
- **Scatter Laser:** 4x the Photon Rifle's damage at close range, full damage out to 6 m, a smooth taper to 28 m and a 20% floor beyond.
- **Colossus carry-over:** The boss fight keeps your health and ammo from level 5, and retries restore that entry state.
- **Colossus PA voice:** The Colossus speaks over the mall PA in the mall announcer's voice, with an intro reveal, phase lines, mid-fight taunts, a final line and syllable-synced visor and seam glow.
- **Colossus death cinematic:** Framed on where the Colossus actually fell.
- **Movement fixes:** Taller escalator and stair rail colliders plus a push-out fallback stop the player landing on or getting wedged by side rails; mannequins no longer get stuck on atrium stairs and escalators or against photo booths and kiosks.
- **Audio fixes:** Music restores reliably after pause and resume, including in Firefox.

## Credit

Designed and directed by Robert Kandle. Built with Grok Bot.

## License

This project is [MIT](LICENSE) licensed, Copyright © 2026 Robert Kandle.

The bundled Three.js library is also MIT licensed. See [licenses/THREEJS-LICENSE](licenses/THREEJS-LICENSE).
