# Mannequin Mayhem: Neon Edition

A browser FPS set in a 1980s neon mall, where the display mannequins have powered up after closing time.

**[Play in your browser](https://rkandle.github.io/mannequin-mayhem/)** — one offline HTML file, no install.

[![Mannequin Mayhem: Neon Edition cover art](media/cover.jpg)](https://rkandle.github.io/mannequin-mayhem/)

[![Gameplay: a mannequin shatters into neon shards in the 1980s neon mall](media/gameplay.gif)](https://rkandle.github.io/mannequin-mayhem/)

## Trailer

[![Mannequin Mayhem: Neon Edition | Game Trailer](media/trailer-thumbnail.jpg)](https://rkandle.github.io/mannequin-mayhem/media/trailer.mp4)

**[Watch the 30-second trailer](https://rkandle.github.io/mannequin-mayhem/media/trailer.mp4)**

## Project Overview

An independent project exploring the capabilities of generative AI in software development, interactive entertainment and rapid product prototyping.

I directed the project from initial concept through final polish, using Grok as an AI development collaborator. The project combines cinematic environmental design, creative direction, game mechanics, procedural content generation and automated software testing.

## AI-Assisted Development Methodology

The project explores a human-directed, AI-assisted approach to software development, using Grok as a development collaborator throughout the product lifecycle from initial concept through final polish.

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
- **Fully procedural assets:** Sound effects and the darksynth soundtrack are synthesized at runtime with the Web Audio API (oscillators, noise, filters, convolver reverb), and textures are drawn to canvas in code. The game loads no external image or audio files.
- **Three-phase boss fight:** The Colossus is a 4.8 m, 4,875 HP boss driven by a data table that switches phase at 100%, 66% and 33% health.
  - Each phase exposes different glowing weak points: knees, then shoulders and elbows, then head and chest core. Weak points take direct damage and crack and shatter into neon shards; the armoured body takes much less.
  - Every attack is telegraphed with a wind-up pose, a floor warning and an on-screen call-out (1.2 to 1.75 s depending on phase and attack): ground-slam shockwaves you jump, thrown sweep blades, and mannequin summons in phases 2 and 3.
  - Reinforcement waves of 2, 3 and 4 mannequins arrive at 75%, 50% and 25% health, with at most six minions alive and a slow trickle below 25%.
- **Adaptive performance:** In Auto quality (the default), the game checks every 4 s and steps down one of four levels whenever its smoothed frame time is above 1/22 s (about 22 fps). It only ever steps down during a session. High renders at a pixel ratio capped at 1.5 with bloom and post-processing; Medium caps the pixel ratio at 1; Low turns bloom and post-processing off; Lowest also drops the pixel ratio to 0.8 and disables shadow maps. Settings also offer fixed High, Medium and Low.
- **Fair aiming:** Every shot (and every Scatter Laser pellet) is a raycast against invisible, simplified hit volumes: a body box, a legs box and a head sphere per mannequin. These are larger than the visible mesh; the head sphere has a 0.25 m radius against a visible head of roughly 0.12 m. Spread is lowest when aimed and standing still, and widens with firing, movement and jumping. The Scatter Laser and Ion Sidearm lose damage with distance, to a floor of 15%.
- **Tested:** 485 automated tests (225 in `test2`, 51 in `test15`, 193 in `test17`, 16 in `test_debug_gate`) run in headless Chrome through Node.js and Playwright. They cover, for example, mannequins routing between floors, walking every escalator and staircase, the boss's weak points and pathing, a scripted bot beating the Colossus without god mode, and `window.__game` staying hidden unless the page is opened with `?debug`. [![Tests](https://github.com/Rkandle/mannequin-mayhem/actions/workflows/test.yml/badge.svg)](https://github.com/Rkandle/mannequin-mayhem/actions)
- **Code tour:**
  - [`src/parts/06_enemies.js`](src/parts/06_enemies.js): mannequin rigs and hit volumes, the nav grids, `NavHeap` and the shared A*, and multi-floor routing and chase behaviour.
  - [`src/parts/06b_boss.js`](src/parts/06b_boss.js): the Colossus, with its phase table, weak points, telegraphed attacks, reinforcement waves, body-sized nav grid and intro cinematic.
  - [`src/parts/08_game.js`](src/parts/08_game.js): firing and spread, wave spawning, the main loop and the adaptive quality levels.

## Technical Architecture

- **Frontend:** HTML5, CSS and JavaScript
- **3D Rendering:** Three.js and WebGL
- **Build System:** Python
- **Deployment:** GitHub Pages and standalone HTML

## Testing and Validation

The automated test suite covers gameplay mechanics, spatial navigation, collision detection, environmental consistency, level progression, boss behavior and runtime stability.

**Validation Result: 485 automated tests passed in headless Chrome.**

## Evaluation Integrity & Quality Assurance

Following initial development, I directed a [comprehensive integrity audit](https://github.com/Rkandle/mannequin-mayhem/commit/50145e18aedf31186177672f934d673fdffc027e) of the AI-generated automated test suite to identify false-positive results, vacuous assertions, insufficient validation criteria and suppressed failures.

The audit strengthened acceptance criteria, eliminated always-passing assertions, improved failure propagation and refined performance measurement across execution environments.

The resulting suite comprises 485 automated tests, with continuous integration through GitHub Actions.

This process demonstrates the importance of independently evaluating not only AI-generated outputs, but also the reliability of the mechanisms used to assess them.

## Features

- Three-story 1980s neon mall, about 25,000 m² on the ground floor
- Six neon energy weapons
- Ion Sidearm QuickDraw: the sidearm is drawn twice as fast as every other weapon (0.18 s instead of 0.36 s)
- Mannequins shatter into neon shards (no gore)
- A* pathfinding
- A giant mannequin final boss with three phases
- Original procedurally synthesized darksynth soundtrack and Web Audio sound effects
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

**QuickDraw:** switching to the Ion Sidearm (<kbd>4</kbd>, <kbd>Q</kbd>, the mouse wheel or the gamepad bumpers) takes 0.18 s, twice as fast as the 0.36 s swap of every other weapon, so it works as a fast emergency draw. The shorter swap speeds up both the lowering and raising animation and the delay before you can fire.

## Build and test

```bash
npm install
python3 src/build.py    # rebuilds index.html from src/parts
npm test                # needs Google Chrome at /usr/bin/google-chrome
```

Game source lives in `src/parts/`. The build script concatenates those parts, embeds [Three.js](https://threejs.org/) r160, and writes `index.html`.

## Credit

Designed and directed by Robert Kandle. Built with Grok.

## License

This project is [MIT](LICENSE) licensed, Copyright © 2026 Robert Kandle.

The bundled Three.js library is also MIT licensed. See [licenses/THREEJS-LICENSE](licenses/THREEJS-LICENSE).
