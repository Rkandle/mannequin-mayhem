# Mannequin Mayhem: Neon Edition

A browser FPS set in a 1980s neon mall, where the display mannequins have powered up after closing time.

**[Play in your browser](https://rkandle.github.io/mannequin-mayhem/)** — one offline HTML file, no install.

![The three-story neon concourse of the mall](media/concourse.jpg)

## Trailer

[![Contact sheet from the 30-second trailer](media/contact-sheet.jpg)](https://rkandle.github.io/mannequin-mayhem/media/trailer.mp4)

[Watch the 30-second trailer](https://rkandle.github.io/mannequin-mayhem/media/trailer.mp4)

## Features

- Three-story 1980s neon mall, about 25,000 m² on the ground floor
- Six neon energy weapons
- Mannequins shatter into neon shards — no gore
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
