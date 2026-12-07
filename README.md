# Mannequin Mayhem: Neon Edition

A browser FPS set in a 1980s neon mall, where the display mannequins have powered up after closing time.

**[Play in your browser](https://rkandle.github.io/mannequin-mayhem/)** — one offline HTML file, no install.

[![Mannequin Mayhem: Neon Edition cover art](media/cover.jpg)](https://rkandle.github.io/mannequin-mayhem/)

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

## Technical Architecture

- **Frontend:** HTML5, CSS and JavaScript
- **3D Rendering:** Three.js and WebGL
- **Enemy Navigation:** A* pathfinding
- **Audio:** Real-time procedural synthesis using the Web Audio API
- **Visual Assets:** Procedurally generated textures
- **Build System:** Python
- **Automated Testing:** Node.js, Playwright and headless Chrome
- **Deployment:** GitHub Pages and standalone HTML

## Testing and Validation

The automated test suite covers gameplay mechanics, spatial navigation, collision detection, environmental consistency, level progression, boss behavior and runtime stability.

**Validation Result: 335 automated tests passed in headless Chrome.**

## Features

- Three-story 1980s neon mall, about 25,000 m² on the ground floor
- Six neon energy weapons
- Mannequins shatter into neon shards (no gore)
- A* pathfinding
- A giant mannequin final boss with three phases
- Original procedurally synthesized darksynth soundtrack and Web Audio sound effects
- All textures generated in code
- Ships as a single offline HTML file

![The giant mannequin final boss](media/boss.jpg)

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
npm test                # needs Chrome or Chromium, or set CHROME_PATH
```

Game source lives in `src/parts/`. The build script concatenates those parts, embeds [Three.js](https://threejs.org/) r160, and writes `index.html`.

## Credit

Created by Robert Kandle with Grok Bot.

## License

This project is [MIT](LICENSE) licensed, Copyright © 2026 Robert Kandle.

The bundled Three.js library is also MIT licensed. See [licenses/THREEJS-LICENSE](licenses/THREEJS-LICENSE).
