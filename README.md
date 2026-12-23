# CINDER — A Halvern Survival Horror

A fully 3D survival-horror game (first-person **and** third-person) built with three.js and Vite.
Every model, texture, sound and piece of music is generated procedurally in code — no external assets.

Nadia Kerr, a paramedic, wakes beside her wrecked ambulance in quarantined Halvern. She has to find her
brother Eli, survive the infected and a relentless hunter, and learn why the city was really sacrificed.
7 chapters, 2 bosses plus a stalker, 3 endings. A first playthrough takes about 60–90 minutes.

## Launching

Requirements: Node.js 18+ and a modern browser (Chrome, Edge or Firefox) with WebGL 2.

```
npm install
npm run build
npm start            # serves dist/ at http://localhost:8080
```

On Windows you can double-click **start-game.bat** instead: it installs, builds, starts the server and opens the browser.
For development with hot reload, use `npm run dev`.

Click the game window to capture the mouse. Esc releases it and pauses. Headphones are recommended.

### Building a standalone executable
The game is a static web app in `dist/`, so it can be wrapped as a desktop app:
- **Electron:** `npm i -D electron`, then create `electron-main.js` that opens a `BrowserWindow` loading `dist/index.html`, and package it with `electron-builder`.
- **Tauri:** `npm create tauri-app`, then point `frontendDist` at `../dist`.

The `dist/` folder can also be uploaded to any static web host as it is.

## Controls (keyboard and mouse — all rebindable in Settings → Controls)
| Action | Key | Action | Key |
|---|---|---|---|
| Move | W A S D | Aim / Fire | Right / Left mouse |
| Sprint | Shift | Crouch | Ctrl or C |
| Dodge | Space | Reload | R |
| Interact / struggle | E | Inventory | Tab |
| Map | M | Flashlight | F |
| **Switch first/third person** | **V** | Pause | Esc |
| Quick knife | B | Quick heal | H |
| Inspect weapon | I | Swap shoulder (third-person) | Q |
| Weapon slots / next | 1–7 / X, mouse wheel | Skip cutscene | Esc or E |

Gamepads with the standard layout are supported (layout listed in Settings → Controls).

**Menus without a mouse:** every menu, the inventory, the map, puzzles and settings can be driven with the keyboard. Use ↑ ↓ ← → (or WASD) to move the highlight, Enter or Space to confirm, Esc to go back. On sliders and dropdowns, ← → change the value. A gamepad D-pad, A and B work the same way.

## Camera perspectives
- **Third-person:** over-the-shoulder camera with camera collision, shoulder swap and adjustable distance.
- **First-person:** eye-level camera with arm and weapon animations (aim, fire, reload, inspect, switch, interact, heal), head bob, and the character's own body hidden.
- Switch with **V** or in **Settings → Camera → Camera Perspective**. The change is instant and smooth and keeps your position, health, inventory, ammo, enemies and progress. The perspective is saved with each campaign and restored when you load it. Switching is disabled only during cutscenes, while grabbed, while knocked down, and on death.

## Features
- **Difficulties:** Easy, Normal, Hard and Hardcore. They change enemy health, damage, speed and perception, the amount of ammo and healing found, and boss health. Easy adds extra checkpoints. Hardcore requires a Recorder Tape for every save.
- **Weapons:** knife, pistol, .44 revolver (pierces), shotgun (knocks enemies down), SMG, grenades and molotovs. Headshots, leg shots (which create crawlers), critical hits, staggers, recoil, reloads, and crafting (gunpowder, ammo, medkits, molotovs, fuses).
- **Enemies:** walkers, runners, crawlers, brutes, Shriekers (spit acid, scream to summon others), the unkillable **Collector** stalker (it hunts by scent and loses you if you hide in a locker or a safe room), and two bosses with phases: the **Butcher** and the **Host**.
- **Systems:** grid inventory (use, examine in 3D, combine, move, discard), item boxes, a map with zone tabs (explored rooms, locked/unlocked doors, exits, saves, items), objectives, documents (5 secret Black Files), puzzles (padlock, keypads, breaker load-balancing, valve order, reagent synthesis), and a horror-event director.
- **Scattered supplies:** besides the hand-placed items, every room in every area holds extra first aid (bandages, Field Kits, First Aid Sprays) and ammo for the weapons you can have by that point. That's about 170 caches on Normal, fewer on Hard and Hardcore, more on Easy. Positions are fixed per area, and collected supplies never respawn. The map marks the supplies you've seen by type (first aid, ammo, weapons, keys, unread files), shows a count per area, and remembers areas you've left.
- **Saving:** 6 manual slots at recorders (on Easy and Normal you can also save from the pause menu when no enemies are hunting you), a checkpoint autosave, Continue, overwrite confirmation, and a backup copy of each save to guard against corruption. Everything is stored in the browser's localStorage.
- **Endings:** A (escape), B (sacrifice) and C (secret — find all five Black Files and broadcast them).
- **Extras:** achievements (16), bestiary, characters, gallery of 3D renders, documents, statistics, credits.

## Settings (all persistent; Apply / Cancel / Restore Defaults)
- **Display:** fullscreen, render scale, frame-rate limit, brightness, gamma, UI scale.
- **Graphics:** quality presets, shadows, texture filtering, MSAA, post-processing, bloom, grain, particles, view distance, flashlight.
- **Audio:** master, music, effects, ambience, voice/radio, horror stingers; mute when unfocused; sound occlusion.
- **Gameplay:** aim assist, interaction assistance, hints, auto-reload, toggle/hold sprint and aim, damage indicators.
- **Camera:** perspective, field of view, distance, sensitivity, invert, smoothing, shake, cinematic horror camera focus, head bob, reduced motion.
- **Controls:** key remapping and controller options.
- **Accessibility:** subtitles (size, background, speaker labels), colorblind palettes, reduced flashing, high-contrast prompts.

Some options are limited by the browser:
- V-Sync is always on, so only a frame-rate cap is offered.
- Windowed, borderless and exclusive fullscreen modes, and choosing an audio output device, are not available.
- **Exit Game** cannot close a browser tab.

## Tests
`node tests/full.mjs` (after `npm run build`) runs an automated play-test in headless Edge or Chrome:
- menus and settings
- the 12 perspective-switching checks
- movement, combat and interaction in both perspectives
- pause freeze, save/load and persistence
- every zone in both perspectives
- both bosses, game over and checkpoint restart
- the true ending

Also: `node tests/keynav.mjs` (keyboard-only menus) and `node tests/loot.mjs` (scattered supplies and map markers).

Screenshots and `results.json` are written to `tests/out/`.

## Project layout
```
src/main.js            boot, render pipeline, loop, game API, perspective switching
src/ui/                HUD, menus, settings, inventory, map, puzzles, endings (ui.js, style.css)
src/core/              input, audio synthesis, physics/navigation, particles, procedural textures
src/game/              player, camera rig, first-person viewmodel, weapons, zombies, bosses, world, save, story
src/models/            procedural humanoids, props, items and icons
src/levels/            the 8 zones (streets → escape)
tests/                 headless automated tests
```
