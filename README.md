# Fjord Collimator

**Game ID: G1212** — a dependency-free 2D pixel-art optics puzzle built with HTML5 Canvas, CSS, and vanilla JavaScript modules.

## Run

Open `index.html` in a modern browser, or serve this folder from a local web server. The game uses ES modules and the Web Audio API; no external game or audio assets are required.

## Objective

Tune glacier-floe collimators until the five particle rays travel in parallel, then guide every required ray through the relay and exit apertures. Watch the moving iceberg paths, compensate for thermal expansion and contraction, and complete each field study before the timer or field stability runs out.

- **Level 1 — The Stillwater Run:** a controlled tutorial channel with one stable rig and forgiving apertures.
- **Level 2 — The Needle Fjord:** unlocks after completing Level 1. Coordinate two linked rigs, track stronger thermal drift, and avoid periodic iceberg calving.

## Controls

- **WASD / arrow keys:** move the glacier research engineer.
- **E:** interact with the field console, sample, or nearby collimator.
- **Q / R:** rotate the engaged rig.
- **Mouse / touch:** drag a collimator dial to change its direction.
- **Angle slider:** steer the active rig. **Lens focus slider:** tune ray parallelism.
- **Thermal damper:** compensate for temperature-driven position, spacing, and alignment changes.
- **Fire Beam:** emit a five-ray pulse. **Reset:** restart the current level.
- **Menu:** pause and return to the main menu.

Use the **How to Play** screen for a guided overview. Music, sound effects, and reduced ambient motion can be toggled in **Settings**. Level 2 unlock progress is saved in browser local storage.

## Structure

- `index.html`, `style.css` — accessible menu, HUD, and responsive presentation.
- `js/main.js`, `js/menu.js` — app bootstrap, menus, level selection, and unlocks.
- `js/game.js` — player controls, scoring, objectives, timers, progression, and game states.
- `js/physics.js` — ray propagation, parallelism, apertures, collisions, calving events, and thermal cycles.
- `js/player.js` — player movement, interaction detection, and solid-object collision.
- `js/renderer.js` — the responsive 800×500 pixel-art canvas and animated effects.
- `js/audio.js` — locally synthesized ambient music and sound effects.
- `js/levels.js` — separate Level 1 and Level 2 puzzle and environment data.
- `assets/` — reserved for optional local art; the current visuals are drawn on canvas.
