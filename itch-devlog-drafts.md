# Mannequin Mayhem: Neon Edition
## Private beta devlog drafts

These drafts are for a private itch.io page. They are not published.

### Devlog 1: The mall fights back

The private beta keeps the neon mall run and adds pressure that you can read before it lands.

Balcony mannequins throw slow shots you can sidestep. Melee swings flash during the wind-up, and the hit only lands if you are still in range when the swing resolves. Fast mannequins scatter when a big one shatters, and a lost line of sight sends them to the last place they saw you.

Weapons now cover different jobs. The Arc Cannon chains to a nearby target. The Lancer is the answer to big and shielded mannequins. Switching weapons to finish a combo pays a variety bonus. Aggressive close kills and headshots on weakened mannequins can drop health.

A hit flashes a short arc around the crosshair on the side the damage came from. Controllers can rumble: a light pulse for the Photon Rifle, a heavier pulse for the Scatter Laser and the Colossus. Vibration can be turned off in Settings.

### Devlog 2: Pace, difficulty, and coming back

Waves ease off after a burst of damage, then ramp back up. Level 3 introduces a mini-elite with a shockwave you can jump. Before the Level 5 boss, the beta shows the loadout you are carrying in.

Easy, Normal, Hard, and Mayhem are separate presets. Normal is the baseline: player damage scale 1.0. Mayhem sits after Hard, with heavier hits, faster chase, scarcer health, and a harder Colossus. The Mayhem button breathes in the difficulty menu. The HUD and results card keep a steady magenta glow. After a death, the beta can offer an easier preset. Progress and best scores save separately for each difficulty in beta-only browser storage, and the title screen shows Continue when a run is waiting.

Raw mouse input is on when the browser allows it, with a fallback when it does not. Mouse sensitivity and gamepad sensitivity are separate sliders. Hiding the tab pauses an active run. Cinematics and the results card keep playing.

Results can be copied or downloaded as an image. A seeded daily challenge runs for three minutes on the same layout for everyone that day.

### Devlog 3: Light, sound, and the offline build

The private beta bakes neon lightmaps onto the three-story spine and keeps realtime lights for weapons and effects. Props carry baked ambient occlusion. Weapons and gloves use dedicated normal, roughness, and emissive maps. Mannequins switch through three levels of detail, sooner on lower quality tiers. Modular kit pieces dress the concourse without changing collision. Reflection panoramas replace the old hand-drawn floor environment, and storefronts on High and Medium show mapped interiors.

Mannequin wake, move, and shatter sounds now differ by type. Footsteps and missed shots follow the surface underfoot. Below 35 health, a pulse fades in and the music ducks slightly. Sounds behind walls are muffled, and store and carpet zones use a shorter reverb.

The game stays one offline HTML file. Startup yields so the loading bar can move. If the graphics context is lost, the run pauses and a recovery banner appears.

## Controls

Keyboard and mouse
- Move: WASD
- Look: mouse
- Fire: left mouse
- Aim or alternate: right mouse, if the weapon uses it
- Jump: Space
- Sprint: Shift
- Reload: R
- Switch weapon: 1-6 or mouse wheel
- Pause: Esc

Gamepad
- Move: left stick
- Look: right stick
- Fire: right trigger
- Jump: A / Cross
- Sprint: left stick click
- Reload: X / Square
- Switch weapon: bumpers
- Pause: Start / Options

Settings include mouse sensitivity, gamepad sensitivity, raw mouse input, controller vibration, invert Y, volume, and quality.
